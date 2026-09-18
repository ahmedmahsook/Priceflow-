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
	walletClient      *client.WalletClient
	orderClient       *client.OrderClient
	escrowClient      *client.EscrowClient
	disputeClient     *client.DisputeClient
	platformWalletID  string
}
func NewAdminHandler(
	authClient *client.AuthClient,
	persistenceClient *client.PersistenceClient,
	walletClient *client.WalletClient,
	orderClient *client.OrderClient,
	escrowClient *client.EscrowClient,
	disputeClient *client.DisputeClient,
	platformWalletID string,
) *AdminHandler {
	return &AdminHandler{
		authClient:        authClient,
		persistenceClient: persistenceClient,
		walletClient:      walletClient,
		orderClient:       orderClient,
		escrowClient:      escrowClient,
		disputeClient:     disputeClient,
		platformWalletID:  platformWalletID,
	}
}

func (h *AdminHandler) ListUsers(c *fiber.Ctx) error {
	resp, err := h.authClient.ListUsers(
		c.Context(),
		&pb.ListUsersRequest{},
	)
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

func (h *AdminHandler) GetDispute(c *fiber.Ctx) error {
	disputeID := c.Params("id")

	if err := uuid.Validate(disputeID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid dispute id",
		})
	}

	resp, err := h.disputeClient.GetDispute(
		c.Context(),
		&pb.GetDisputeRequest{
			DisputeId: disputeID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get dispute",
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.JSON(resp.Dispute)
}

func (h *AdminHandler) GetDisputeByOrderID(c *fiber.Ctx) error {
	orderID := c.Params("id")

	if err := uuid.Validate(orderID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid order id",
		})
	}

	resp, err := h.disputeClient.GetDisputeByOrderID(
		c.Context(),
		&pb.GetDisputeByOrderIDRequest{
			OrderId: orderID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get dispute",
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.JSON(resp.Dispute)
}

func (h *AdminHandler) UpdateDisputeStatus(c *fiber.Ctx) error {
	disputeID := c.Params("id")

	if err := uuid.Validate(disputeID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid dispute id",
		})
	}

	var body struct {
		Status string `json:"status"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.Status == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "status is required",
		})
	}

	resp, err := h.disputeClient.UpdateDisputeStatus(
		c.Context(),
		&pb.UpdateDisputeStatusRequest{
			DisputeId: disputeID,
			Status:    body.Status,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to update dispute status",
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.JSON(resp.Dispute)
}

func (h *AdminHandler) ResolveDispute(c *fiber.Ctx) error {
	disputeID := c.Params("id")

	if err := uuid.Validate(disputeID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid dispute id",
		})
	}

	adminID, ok := c.Locals("user_id").(string)
	if !ok || adminID == "" {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "user not authenticated",
		})
	}

	if err := uuid.Validate(adminID); err != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{
			"error": "invalid authenticated user id",
		})
	}

	var body struct {
		Status     string `json:"status"`
		Resolution string `json:"resolution"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.Status == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "status is required",
		})
	}

	if body.Resolution == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "resolution is required",
		})
	}

	resp, err := h.disputeClient.ResolveDispute(
		c.Context(),
		&pb.ResolveDisputeRequest{
			DisputeId:  disputeID,
			Status:     body.Status,
			Resolution: body.Resolution,
			ResolvedBy: adminID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to resolve dispute",
		})
	}

	if !resp.Success {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.Error,
		})
	}

	return c.JSON(resp.Dispute)
}
func (h *AdminHandler) GetPlatformWallet(c *fiber.Ctx) error {
	resp, err := h.walletClient.GetPlatformWallet(
		c.Context(),
		&pb.GetPlatformWalletRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get platform wallet",
		})
	}

	if resp.Wallet == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "platform wallet not found",
		})
	}

	return c.JSON(resp.Wallet)
}
func (h *AdminHandler) GetPlatformWalletTransactions(c *fiber.Ctx) error {
	if h.platformWalletID == "" {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "platform wallet id is not configured",
		})
	}

	limit := int32(50)
	offset := int32(0)

	resp, err := h.walletClient.GetTransactions(
		c.Context(),
		&pb.GetTransactionsRequest{
			UserId: h.platformWalletID,
			Limit:  limit,
			Offset: offset,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get platform wallet transactions",
		})
	}

	return c.JSON(resp.Transactions)
}
func (h *AdminHandler) ListOrders(c *fiber.Ctx) error {
	resp, err := h.orderClient.ListOrders(
		c.Context(),
		&pb.ListOrdersRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list orders",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetOrders())
}
func (h *AdminHandler) ListEscrows(c *fiber.Ctx) error {
	resp, err := h.escrowClient.ListEscrows(
		c.Context(),
		&pb.ListEscrowsRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list escrows",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetEscrows())
}