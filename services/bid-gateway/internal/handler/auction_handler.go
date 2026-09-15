package handler

import (
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/timestamppb"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
)

type AuctionHandler struct {
	persistenceClient *client.PersistenceClient
}

func NewAuctionHandler(
	persistenceClient *client.PersistenceClient,
) *AuctionHandler {
	return &AuctionHandler{
		persistenceClient: persistenceClient,
	}
}

type createAuctionRequest struct {
	Title         string    `json:"title"`
	Description   string    `json:"description"`
	ImageURL      string    `json:"image_url"`
	StartingPrice int64     `json:"starting_price"`
	StartAt       time.Time `json:"start_at"`
	ClosesAt      time.Time `json:"closes_at"`
}

func (h *AuctionHandler) CreateAuction(c *fiber.Ctx) error {
	var req createAuctionRequest

	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	sellerID, ok := c.Locals("user_id").(string)
	if !ok || sellerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	if err := uuid.Validate(sellerID); err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	if !req.StartAt.Before(req.ClosesAt) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "start time must be before close time",
		})
	}

	resp, err := h.persistenceClient.CreateAuction(
		c.Context(),
		&pb.CreateAuctionRequest{
			SellerId:      sellerID,
			Title:         req.Title,
			Description:   req.Description,
			ImageUrl:      req.ImageURL,
			StartingPrice: req.StartingPrice,
			StartAt:       timestamppb.New(req.StartAt),
			ClosesAt:      timestamppb.New(req.ClosesAt),
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(resp.Auction)
}

func (h *AuctionHandler) ListAuctions(c *fiber.Ctx) error {
	resp, err := h.persistenceClient.ListAllAuctions(
		c.Context(),
		&pb.ListAllAuctionsRequest{},
	)
	if err != nil {
	return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
		"error": "ListAllAuctions failed: " + err.Error(),
	})
}

	return c.JSON(resp.Auctions)
}

func (h *AuctionHandler) GetAuction(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.persistenceClient.GetAuction(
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

	return c.JSON(resp.Auction)
}

func (h *AuctionHandler) ListUpcoming(c *fiber.Ctx) error {
	resp, err := h.persistenceClient.ListUpcomingAuctions(
		c.Context(),
		&pb.ListUpcomingAuctionsRequest{
			Now: timestamppb.Now(),
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	return c.JSON(resp.Auctions)
}

func (h *AuctionHandler) GetAuctionResult(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if uuid.Validate(auctionID) != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.persistenceClient.GetMatchByItemID(
		c.Context(),
		&pb.GetMatchByItemIDRequest{
			ItemId: auctionID,
		},
	)

	if err != nil {
		if status.Code(err) == codes.NotFound {
			return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
				"error": "no result for this auction yet",
			})
		}

		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction result",
		})
	}

	return c.JSON(resp.Match)
}
