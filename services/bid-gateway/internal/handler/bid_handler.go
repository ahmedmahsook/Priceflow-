package handler

import (
	"fmt"
	"log"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
)

type BidHandler struct {
	bidBookClient     *client.BidBookClient
	persistenceClient *client.PersistenceClient
	walletClient      *client.WalletClient
	wsManager         *priceflowws.Manager
}

func NewBidHandler(
	bidBookClient *client.BidBookClient,
	persistenceClient *client.PersistenceClient,
	walletClient *client.WalletClient,
	wsManager *priceflowws.Manager,
) *BidHandler {
	return &BidHandler{
		bidBookClient:     bidBookClient,
		persistenceClient: persistenceClient,
		walletClient:      walletClient,
		wsManager:         wsManager,
	}
}

type placeBidRequest struct {
	Price int64 `json:"price"`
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

	bidID := uuid.NewString()

	// Hold the bidder's money before placing the bid.
	holdResp, err := h.walletClient.Hold(
		c.Context(),
		&pb.HoldRequest{
			UserId:      bidderID,
			Amount:      req.Price,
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
		Price:    req.Price,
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
				Amount:      req.Price,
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
				Amount:      req.Price,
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
				UserId:      resp.OutbidBid.BidderId,
				Amount:      resp.OutbidBid.Price,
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

	// Existing WebSocket broadcasts.
	h.wsManager.BroadcastAuction(
		auctionID,
		map[string]any{
			"type": "BID_PLACED",
			"bid":  resp.YourBid,
		},
	)

	if resp.OutbidBid != nil {
		h.wsManager.BroadcastAuction(
			auctionID,
			map[string]any{
				"type": "OUTBID",
				"bid":  resp.OutbidBid,
			},
		)
	}

	if resp.ClosesAt != nil {
		h.wsManager.BroadcastAuction(
			auctionID,
			map[string]any{
				"type":     "AUCTION_EXTENDED",
				"closes_at": resp.ClosesAt,
			},
		)
	}

	return c.Status(fiber.StatusCreated).JSON(resp)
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

	return c.JSON(fiber.Map{
		"id":        resp.TopBid.BidId,
		"bidder_id": resp.TopBid.BidderId,
		"item_id":   resp.TopBid.ItemId,
		"amount":    resp.TopBid.Price,
		"timestamp": resp.TopBid.SubmittedAt.AsTime().Format(time.RFC3339),
	})
}