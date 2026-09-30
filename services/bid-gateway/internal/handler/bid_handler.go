package handler

import (
	"fmt"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	"github.com/ahmedmahsook/priceflow/pkg/money"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
)

type BidHandler struct {
	bidBookClient      *client.BidBookClient
	persistenceClient  *client.PersistenceClient
	walletClient       *client.WalletClient
	notificationClient *client.NotificationClient
	wsManager          *priceflowws.Manager
}

func NewBidHandler(
	bidBookClient *client.BidBookClient,
	persistenceClient *client.PersistenceClient,
	walletClient *client.WalletClient,
	notificationClient *client.NotificationClient,
	wsManager *priceflowws.Manager,
) *BidHandler {
	return &BidHandler{
		bidBookClient:      bidBookClient,
		persistenceClient:  persistenceClient,
		walletClient:       walletClient,
		notificationClient: notificationClient,
		wsManager:          wsManager,
	}
}

type placeBidRequest struct {
	Price int64 `json:"price"`
}

func bidToAPI(bid *pb.Bid) fiber.Map {
	if bid == nil {
		return nil
	}

	displayAmount := money.Amount(bid.Price).Display()

	return fiber.Map{
		"id":        bid.BidId,
		"bidder_id": bid.BidderId,
		"item_id":   bid.ItemId,
		"amount":    displayAmount.Amount,
		"currency":  displayAmount.Currency,
		"timestamp": bid.SubmittedAt.AsTime().Format(time.RFC3339),
	}
}

func (h *BidHandler) PlaceBid(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	bidderID, ok := c.Locals("user_id").(string)
	if !ok || bidderID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	var req placeBidRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	amount, err := money.FromRupees(req.Price)
	if err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	auctionResp, err := h.persistenceClient.GetAuction(
		c.Context(),
		&pb.GetAuctionRequest{
			AuctionId: auctionID,
		},
	)

	if err != nil {
		if status.Code(err) == codes.NotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "auction not found",
			})
		}

		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction",
		})
	}

	// Seller cannot bid on their own auction.
	if auctionResp.Auction.SellerId == bidderID {
		return c.Status(fiber.StatusForbidden).JSON(fiber.Map{
			"error": "you cannot bid on your own auction",
		})
	}

	bidID := uuid.NewString()

	// Hold the bidder's money before placing the bid.
	holdResp, err := h.walletClient.Hold(
		c.Context(),
		&pb.HoldRequest{
			UserId:      bidderID,
			Amount:      amount.Paise(),
			ReferenceId: fmt.Sprintf("bid:%s:hold", bidID),
		},
	)

	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to process wallet hold",
		})
	}

	if !holdResp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "insufficient wallet balance",
		})
	}

	bid := &pb.Bid{
		BidId:    bidID,
		BidderId: bidderID,
		ItemId:   auctionID,
		Price:    amount.Paise(),
	}

	resp, err := h.bidBookClient.PlaceBid(
		c.Context(),
		&pb.PlaceBidRequest{
			Bid:      bid,
			ClosesAt: auctionResp.Auction.ClosesAt,
		},
	)

	if err != nil {
		// Roll back the wallet hold if BidBook rejects the request.
		_, releaseErr := h.walletClient.Release(
			c.Context(),
			&pb.ReleaseRequest{
				UserId:      bidderID,
				Amount:      amount.Paise(),
				ReferenceId: fmt.Sprintf("bid:%s:hold_rollback", bidID),
			},
		)

		if releaseErr != nil {
			log.Printf(
				"CRITICAL: failed to roll back wallet hold for bid %s: %v",
				bidID,
				releaseErr,
			)
		}

		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.Accepted {
		// BidBook rejected the bid, so release the hold.
		_, releaseErr := h.walletClient.Release(
			c.Context(),
			&pb.ReleaseRequest{
				UserId:      bidderID,
				Amount:      amount.Paise(),
				ReferenceId: fmt.Sprintf("bid:%s:hold_rollback", bidID),
			},
		)

		if releaseErr != nil {
			log.Printf(
				"CRITICAL: failed to roll back wallet hold for rejected bid %s: %v",
							bidID,
				releaseErr,
			)
		}

		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "bid was rejected",
		})
	}

	// New bid accepted. Release the previous top bidder's hold.
	if resp.OutbidBid != nil {
		_, releaseErr := h.walletClient.Release(
			c.Context(),
			&pb.ReleaseRequest{
				UserId: resp.OutbidBid.BidderId,
				Amount: resp.OutbidBid.Price,
				ReferenceId: fmt.Sprintf(
					"bid:%s:release",
					resp.OutbidBid.BidId,
				),
			},
		)

		if releaseErr != nil {
			log.Printf(
				"CRITICAL: failed to release outbid hold for bidder %s (bid %s): %v",
				resp.OutbidBid.BidderId,
				resp.OutbidBid.BidId,
				releaseErr,
			)
		}
	}

	// WebSocket broadcast for the newly accepted bid.
	h.wsManager.BroadcastAuction(
		auctionID,
		map[string]any{
			"type": "BID_PLACED",
			"bid":  bidToAPI(resp.YourBid),
		},
	)

	// WebSocket realtime notification for the outbid bidder.
	if resp.OutbidBid != nil {
		newBidDisplay := money.Amount(resp.YourBid.Price).Display()
		outbidTitle := "You've been outbid"
		outbidMsg := fmt.Sprintf(
			"Your bid has been outbid. The new top bid is ₹%s.",
			newBidDisplay.Amount,
		)

		outbidEvent := map[string]any{
			"type":           "OUTBID",
			"bid":            bidToAPI(resp.OutbidBid),
			"title":          outbidTitle,
			"message":        outbidMsg,
			"reference_type": "AUCTION",
			"reference_id":   auctionID,
			"user_id":        resp.OutbidBid.BidderId,
		}

		h.wsManager.BroadcastAuction(auctionID, outbidEvent)
		h.wsManager.SendToUser(resp.OutbidBid.BidderId, outbidEvent)

		// Persistent notification for the outbid bidder.
		_, notificationErr := h.notificationClient.CreateNotification(
			c.Context(),
			&pb.CreateNotificationRequest{
				UserId:        resp.OutbidBid.BidderId,
				Type:          "OUTBID",
				Title:         outbidTitle,
				Message:       outbidMsg,
				ReferenceType: "AUCTION",
				ReferenceId:   auctionID,
			},
		)

		if notificationErr != nil {
			log.Printf(
				"failed to create outbid notification for user %s: %v",
				resp.OutbidBid.BidderId,
				notificationErr,
			)
		}
	}

	// WebSocket notification when the auction is extended.
	if resp.ClosesAt != nil {
		h.wsManager.BroadcastAuction(
			auctionID,
			map[string]any{
				"type":      "AUCTION_EXTENDED",
				"closes_at": resp.ClosesAt,
			},
		)
	}

	return c.Status(fiber.StatusCreated).JSON(fiber.Map{
		"accepted":   resp.Accepted,
		"your_bid":   bidToAPI(resp.YourBid),
		"outbid_bid": bidToAPI(resp.OutbidBid),
		"closes_at":  resp.ClosesAt,
	})
}
func (h *BidHandler) CancelBid(c *fiber.Ctx) error {
	auctionID := c.Params("id")
	bidID := c.Params("bid_id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	if err := uuid.Validate(bidID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid bid id",
		})
	}

	bidderID, ok := c.Locals("user_id").(string)
	if !ok || bidderID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	resp, err := h.bidBookClient.CancelBid(
		c.Context(),
		&pb.CancelBidRequest{
			BidId:    bidID,
			BidderId: bidderID,
			ItemId:   auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to cancel bid",
		})
	}

	if !resp.Cancelled {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "bid cannot be cancelled",
		})
	}

	if resp.Bid == nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "cancelled bid details missing",
		})
	}

	// Release the cancelled bidder's wallet hold.
	_, err = h.walletClient.Release(
		c.Context(),
		&pb.ReleaseRequest{
			UserId:      bidderID,
			Amount:      resp.Bid.Price,
			ReferenceId: fmt.Sprintf("bid:%s:cancel", resp.Bid.BidId),
		},
	)
	if err != nil {
		log.Printf(
			"CRITICAL: failed to release wallet hold for cancelled bid %s: %v",
			resp.Bid.BidId,
			err,
		)

		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "bid cancelled but failed to release wallet hold",
		})
	}

	// Check who is now the highest active bidder.
	topResp, err := h.bidBookClient.GetTopBid(
		c.Context(),
		&pb.GetTopBidRequest{
			ItemId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "bid cancelled but failed to get new top bid",
		})
	}

	// If another bid became the top bid, hold that bidder's money again.
	if topResp.HasBids && topResp.TopBid != nil {
		_, err = h.walletClient.Hold(
			c.Context(),
			&pb.HoldRequest{
				UserId: topResp.TopBid.BidderId,
				Amount: topResp.TopBid.Price,
				ReferenceId: fmt.Sprintf(
					"bid:%s:rehhold",
					topResp.TopBid.BidId,
				),
			},
		)
		if err != nil {
			log.Printf(
				"CRITICAL: failed to re-hold wallet funds for new top bid %s: %v",
				topResp.TopBid.BidId,
				err,
			)

			return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
				"error": "bid cancelled but failed to re-hold new top bidder",
			})
		}
	}

	// Existing WebSocket broadcast remains here.

	return c.JSON(fiber.Map{
		"cancelled": true,
	})
}

func (h *BidHandler) GetTopBid(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.bidBookClient.GetTopBid(
		c.Context(),
		&pb.GetTopBidRequest{
			ItemId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get top bid",
		})
	}

	if !resp.HasBids || resp.TopBid == nil {
		return c.JSON(nil)
	}

	return c.JSON(bidToAPI(resp.TopBid))
}