package handler

import (
	"github.com/gofiber/fiber/v2"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
)

type WalletHandler struct {
	walletClient *client.WalletClient
}

func NewWalletHandler(walletClient *client.WalletClient) *WalletHandler {
	return &WalletHandler{
		walletClient: walletClient,
	}
}

func (h *WalletHandler) GetWallet(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	resp, err := h.walletClient.GetOrCreateWallet(
		c.Context(),
		&pb.GetWalletRequest{
			UserId: userID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get wallet",
		})
	}

	return c.JSON(resp.Wallet)
}
func (h *WalletHandler) GetActiveHolds(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	resp, err := h.walletClient.GetActiveHolds(
		c.Context(),
		&pb.GetActiveHoldsRequest{
			UserId: userID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get active holds",
		})
	}

	return c.JSON(resp)
}
func (h *WalletHandler) GetTransactions(c *fiber.Ctx) error {
	userID, ok := c.Locals("user_id").(string)
	if !ok || userID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	limit := 20
	offset := 0

	if value := c.QueryInt("limit", 20); value > 0 {
		limit = value
	}

	if value := c.QueryInt("offset", 0); value >= 0 {
		offset = value
	}

	resp, err := h.walletClient.GetTransactions(
		c.Context(),
		&pb.GetTransactionsRequest{
			UserId: userID,
			Limit:  int32(limit),
			Offset: int32(offset),
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get transactions",
		})
	}

	return c.JSON(resp)
}