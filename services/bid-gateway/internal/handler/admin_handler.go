package handler

import (
	"github.com/gofiber/fiber/v2"
	"github.com/google/uuid"

	"github.com/ahmedmahsook/priceflow/pkg/money"
	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
	"google.golang.org/protobuf/types/known/emptypb"
)

type AdminHandler struct {
	authClient        *client.AuthClient
	persistenceClient *client.PersistenceClient
	bidBookClient     *client.BidBookClient
	walletClient      *client.WalletClient
	orderClient       *client.OrderClient
	escrowClient      *client.EscrowClient
	disputeClient     *client.DisputeClient
	wsManager         *priceflowws.Manager
	platformWalletID  string
}

func NewAdminHandler(
	authClient *client.AuthClient,
	persistenceClient *client.PersistenceClient,
	bidBookClient *client.BidBookClient,
	walletClient *client.WalletClient,
	orderClient *client.OrderClient,
	escrowClient *client.EscrowClient,
	disputeClient *client.DisputeClient,
	wsManager *priceflowws.Manager,
	platformWalletID string,
) *AdminHandler {
	return &AdminHandler{
		authClient:        authClient,
		persistenceClient: persistenceClient,
		bidBookClient:     bidBookClient,
		walletClient:      walletClient,
		orderClient:       orderClient,
		escrowClient:      escrowClient,
		disputeClient:     disputeClient,
		wsManager:         wsManager,
		platformWalletID:  platformWalletID,
	}
}

func moneyAmountDisplay(amount int64) money.DisplayAmount {
	return money.Amount(amount).Display()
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

	return c.JSON(auctionsToAPI(resp.Auctions))
}
func (h *AdminHandler) GetAuctionDetails(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	ctx := c.Context()

	auctionResp, err := h.persistenceClient.GetAuction(
		ctx,
		&pb.GetAuctionRequest{
			AuctionId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction",
		})
	}

	if auctionResp.GetAuction() == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "auction not found",
		})
	}

	activeBidsResp, err := h.bidBookClient.ListActiveBids(
		ctx,
		&pb.ListActiveBidsRequest{
			ItemId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get active bids",
		})
	}

	matchResp, err := h.persistenceClient.GetMatchByItemID(
		ctx,
		&pb.GetMatchByItemIDRequest{
			ItemId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction match",
		})
	}

	eventsResp, err := h.persistenceClient.ListEvents(
		ctx,
		&pb.ListEventsRequest{
			AuctionIds: []string{auctionID},
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction events",
		})
	}

	return c.JSON(fiber.Map{
		"auction":      auctionResp.GetAuction(),
		"active_bids":  activeBidsResp.GetBids(),
		"match":        matchResp.GetMatch(),
		"events":       eventsResp.GetEvents(),
	})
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

	if h.wsManager != nil && resp.Dispute != nil {
		h.wsManager.SendToUser(resp.Dispute.BuyerId, map[string]any{
			"type":           "DISPUTE_RESOLVED",
			"title":          "Dispute resolved",
			"message":        "Your dispute has been resolved.",
			"reference_type": "ORDER",
			"reference_id":   resp.Dispute.OrderId,
			"user_id":        resp.Dispute.BuyerId,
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

	return c.JSON(walletToAPI(resp.Wallet))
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

	return c.JSON(ordersToAPI(resp.GetOrders()))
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

	escrows := make([]fiber.Map, 0, len(resp.GetEscrows()))

	for _, escrow := range resp.GetEscrows() {
		escrows = append(escrows, escrowToAPI(escrow))
	}

	return c.JSON(escrows)
}

func (h *AdminHandler) ListRoles(c *fiber.Ctx) error {
	resp, err := h.authClient.ListRoles(
		c.Context(),
		&pb.ListRolesRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list roles",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetRoles())
}

func (h *AdminHandler) CreateRole(c *fiber.Ctx) error {
	var body struct {
		Name        string `json:"name"`
		Description string `json:"description"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if body.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "role name is required",
		})
	}

	resp, err := h.authClient.CreateRole(
		c.Context(),
		&pb.CreateRoleRequest{
			Name:        body.Name,
			Description: body.Description,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to create role",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.Status(fiber.StatusCreated).JSON(resp.GetRole())
}

func (h *AdminHandler) ListPermissions(c *fiber.Ctx) error {
	resp, err := h.authClient.ListPermissions(
		c.Context(),
		&pb.ListPermissionsRequest{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to list permissions",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetPermissions())
}

func (h *AdminHandler) AssignRoleToUser(c *fiber.Ctx) error {
	userID := c.Params("id")

	if err := uuid.Validate(userID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	var body struct {
		RoleID string `json:"role_id"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if err := uuid.Validate(body.RoleID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid role id",
		})
	}

	resp, err := h.authClient.AssignRoleToUser(
		c.Context(),
		&pb.AssignRoleToUserRequest{
			UserId: userID,
			RoleId: body.RoleID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to assign role",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "role assigned successfully",
	})
}

func (h *AdminHandler) RemoveRoleFromUser(c *fiber.Ctx) error {
	userID := c.Params("id")
	roleID := c.Params("role_id")

	if err := uuid.Validate(userID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	if err := uuid.Validate(roleID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid role id",
		})
	}

	resp, err := h.authClient.RemoveRoleFromUser(
		c.Context(),
		&pb.RemoveRoleFromUserRequest{
			UserId: userID,
			RoleId: roleID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to remove role",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "role removed successfully",
	})
}

func (h *AdminHandler) AssignPermissionToRole(c *fiber.Ctx) error {
	roleID := c.Params("id")

	if err := uuid.Validate(roleID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid role id",
		})
	}

	var body struct {
		PermissionID string `json:"permission_id"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if err := uuid.Validate(body.PermissionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid permission id",
		})
	}

	resp, err := h.authClient.AssignPermissionToRole(
		c.Context(),
		&pb.AssignPermissionToRoleRequest{
			RoleId:       roleID,
			PermissionId: body.PermissionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to assign permission",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "permission assigned to role successfully",
	})
}

func (h *AdminHandler) RemovePermissionFromRole(c *fiber.Ctx) error {
	roleID := c.Params("id")
	permissionID := c.Params("permission_id")

	if err := uuid.Validate(roleID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid role id",
		})
	}

	if err := uuid.Validate(permissionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid permission id",
		})
	}

	resp, err := h.authClient.RemovePermissionFromRole(
		c.Context(),
		&pb.RemovePermissionFromRoleRequest{
			RoleId:       roleID,
			PermissionId: permissionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to remove permission",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "permission removed from role successfully",
	})
}

func (h *AdminHandler) AssignPermissionToUser(c *fiber.Ctx) error {
	userID := c.Params("id")

	if err := uuid.Validate(userID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	var body struct {
		PermissionID string `json:"permission_id"`
	}

	if err := c.BodyParser(&body); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid request body",
		})
	}

	if err := uuid.Validate(body.PermissionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid permission id",
		})
	}

	resp, err := h.authClient.AssignPermissionToUser(
		c.Context(),
		&pb.AssignPermissionToUserRequest{
			UserId:       userID,
			PermissionId: body.PermissionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to assign permission",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "permission assigned to user successfully",
	})
}

func (h *AdminHandler) RemovePermissionFromUser(c *fiber.Ctx) error {
	userID := c.Params("id")
	permissionID := c.Params("permission_id")

	if err := uuid.Validate(userID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	if err := uuid.Validate(permissionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid permission id",
		})
	}

	resp, err := h.authClient.RemovePermissionFromUser(
		c.Context(),
		&pb.RemovePermissionFromUserRequest{
			UserId:       userID,
			PermissionId: permissionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to remove permission",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(fiber.Map{
		"message": "permission removed from user successfully",
	})
}

func (h *AdminHandler) GetUserPermissions(c *fiber.Ctx) error {
	userID := c.Params("id")

	if err := uuid.Validate(userID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid user id",
		})
	}

	resp, err := h.authClient.GetUserPermissions(
		c.Context(),
		&pb.GetUserPermissionsRequest{
			UserId: userID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get user permissions",
		})
	}

	if !resp.GetSuccess() {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": resp.GetError(),
		})
	}

	return c.JSON(resp.GetPermissions())
}
func (h *AdminHandler) GetFinancialOverview(c *fiber.Ctx) error {
	ctx := c.Context()

	gmvResp, err := h.escrowClient.GetSettledAmount(
		ctx,
		&emptypb.Empty{},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get GMV",
		})
	}

	revenueResp, err := h.walletClient.GetTotalByTransactionType(
		ctx,
		&pb.GetTotalByTransactionTypeRequest{
			Type: "PLATFORM_FEE",
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get platform revenue",
		})
	}

	payoutResp, err := h.walletClient.GetTotalByTransactionType(
		ctx,
		&pb.GetTotalByTransactionTypeRequest{
			Type: "SELLER_PAYOUT",
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get seller payouts",
		})
	}

	refundResp, err := h.walletClient.GetTotalByTransactionType(
		ctx,
		&pb.GetTotalByTransactionTypeRequest{
			Type: "REFUND",
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get refunds",
		})
	}

	rechargeResp, err := h.walletClient.GetTotalByTransactionType(
		ctx,
		&pb.GetTotalByTransactionTypeRequest{
			Type: "WALLET_RECHARGE",
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get wallet recharge volume",
		})
	}

	gmv := money.Amount(gmvResp.Total).Display()
	revenue := money.Amount(revenueResp.Total).Display()
	payout := money.Amount(payoutResp.Total).Display()
	refund := money.Amount(refundResp.Total).Display()
	recharge := money.Amount(rechargeResp.Total).Display()

	return c.JSON(fiber.Map{
		"gmv": fiber.Map{
			"amount":   gmv.Amount,
			"currency": gmv.Currency,
		},
		"platform_revenue": fiber.Map{
			"amount":   revenue.Amount,
			"currency": revenue.Currency,
		},
		"seller_payouts": fiber.Map{
			"amount":   payout.Amount,
			"currency": payout.Currency,
		},
		"refunds": fiber.Map{
			"amount":   refund.Amount,
			"currency": refund.Currency,
		},
		"wallet_recharges": fiber.Map{
			"amount":   recharge.Amount,
			"currency": recharge.Currency,
		},
	})
}
func (h *AdminHandler) ListAuctionBids(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.persistenceClient.ListBidsByItemID(
		c.Context(),
		&pb.ListBidsByItemIDRequest{
			ItemId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction bids",
		})
	}

	return c.JSON(fiber.Map{
		"auction_id": auctionID,
		"bids":       resp.GetBids(),
	})
}
func (h *AdminHandler) ListAuctionTimeline(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.persistenceClient.ListEvents(
		c.Context(),
		&pb.ListEventsRequest{
			AuctionIds: []string{auctionID},
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction timeline",
		})
	}

	return c.JSON(fiber.Map{
		"auction_id": auctionID,
		"events":     resp.GetEvents(),
	})
}
func (h *AdminHandler) GetAuctionOrder(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.orderClient.GetOrderByAuctionID(
		c.Context(),
		&pb.GetOrderByAuctionIDRequest{
			AuctionId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction order",
		})
	}

	if resp.GetOrder() == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "order not found",
		})
	}

	return c.JSON(resp.GetOrder())
}
func (h *AdminHandler) GetAuctionEscrow(c *fiber.Ctx) error {
	auctionID := c.Params("id")

	if err := uuid.Validate(auctionID); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "invalid auction id",
		})
	}

	resp, err := h.escrowClient.GetEscrowByAuctionID(
		c.Context(),
		&pb.GetEscrowByAuctionIDRequest{
			AuctionId: auctionID,
		},
	)
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "failed to get auction escrow",
		})
	}

	if resp.GetEscrow() == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "escrow not found",
		})
	}

	return c.JSON(resp.GetEscrow())
}