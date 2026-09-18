package handler

import (
	"github.com/gofiber/fiber/v2"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"github.com/google/uuid"
)

type DisputeHandler struct {
	disputeClient *client.DisputeClient
}

func NewDisputeHandler(disputeClient *client.DisputeClient) *DisputeHandler {
	return &DisputeHandler{
		disputeClient: disputeClient,
	}
}

func (h *DisputeHandler) CreateDispute(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	buyerID, ok := c.Locals("user_id").(string)
	if !ok || buyerID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	if err := uuid.Validate(buyerID); err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "invalid authenticated user id",
		})
	}

	var body struct {
		Reason      string `json:"reason"`
		Description string `json:"description"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.Reason == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "reason is required",
		})
	}

	if body.Description == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "description is required",
		})
	}

	resp, err := h.disputeClient.CreateDispute(
		c.Context(),
		&pb.CreateDisputeRequest{
			OrderId:     orderID,
			BuyerId:     buyerID,
			Reason:      body.Reason,
			Description: body.Description,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to create dispute",
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.Status(fiber.StatusCreated).JSON(resp.Dispute)
}
func (h *AdminHandler) ListDisputes(c *fiber.Ctx) error {
	resp, err := h.disputeClient.ListDisputes(
		c.Context(),
		&pb.ListDisputesRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list disputes",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetDisputes())
}