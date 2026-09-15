package handler

import (
	"github.com/gofiber/fiber/v2"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"github.com/google/uuid"
)

type AdminHandler struct {
	authClient        *client.AuthClient
	persistenceClient *client.PersistenceClient
}

func NewAdminHandler(authClient *client.AuthClient, persistenceClient *client.PersistenceClient) *AdminHandler {
	return &AdminHandler{
		authClient:        authClient,
		persistenceClient: persistenceClient,
	}
}

func (h *AdminHandler) ListUsers(c *fiber.Ctx) error {
	resp, err := h.authClient.ListUsers(c.Context(), &pb.ListUsersRequest{})
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list users",
		})
	}

	return c.JSON(resp.Users)
}
func (h *AdminHandler) ListAuctions(c *fiber.Ctx) error {
	resp, err := h.persistenceClient.ListAllAuctions(
		c.Context(),
		&pb.ListAllAuctionsRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list auctions",
		})
	}

	return c.JSON(resp.Auctions)
}

func (h *AdminHandler) CancelAuction(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.persistenceClient.CancelAuction(
		c.Context(),
		&pb.CancelAuctionRequest{
			AuctionId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.JSON(fiber.Map{
		"message": "auction cancelled successfully",
	})
}
