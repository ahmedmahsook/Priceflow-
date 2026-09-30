package handler

import (
	"github.com/gofiber/fiber/v2"

	"github.com/ahmedmahsook/priceflow/pkg/money"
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

func walletToAPI(wallet *pb.Wallet) fiber.Map {
	if wallet == nil {
		return nil
	}

	availableBalance := money.Amount(wallet.AvailableBalance).Display()
	heldBalance := money.Amount(wallet.HeldBalance).Display()

	return fiber.Map{
		"user_id":          wallet.UserId,
		"available_balance": availableBalance.Amount,
		"held_balance":      heldBalance.Amount,
		"currency":          availableBalance.Currency,
		"created_at":        wallet.CreatedAt,
	}
}

func walletHoldToAPI(hold *pb.WalletHold) fiber.Map {
	if hold == nil {
		return nil
	}

	amount := money.Amount(hold.Amount).Display()

	return fiber.Map{
		"id":           hold.Id,
		"user_id":      hold.UserId,
		"amount":       amount.Amount,
		"currency":     amount.Currency,
		"reference_id": hold.ReferenceId,
		"created_at":   hold.CreatedAt,
	}
}

func walletTransactionToAPI(transaction *pb.WalletTransaction) fiber.Map {
	if transaction == nil {
		return nil
	}

	amount := money.Amount(transaction.Amount).Display()

	return fiber.Map{
		"id":           transaction.Id,
		"user_id":      transaction.UserId,
		"type":         transaction.Type,
		"amount":       amount.Amount,
		"currency":     amount.Currency,
		"reference_id": transaction.ReferenceId,
		"created_at":   transaction.CreatedAt,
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

	return c.JSON(walletToAPI(resp.Wallet))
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

	holds := make([]fiber.Map, 0, len(resp.Holds))

	for _, hold := range resp.Holds {
		holds = append(holds, walletHoldToAPI(hold))
	}

	return c.JSON(fiber.Map{
		"holds": holds,
	})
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

	transactions := make([]fiber.Map, 0, len(resp.Transactions))

	for _, transaction := range resp.Transactions {
		transactions = append(
			transactions,
			walletTransactionToAPI(transaction),
		)
	}

	return c.JSON(fiber.Map{
		"transactions": transactions,
	})
}