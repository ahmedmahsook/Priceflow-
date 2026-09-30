package router

import (
	"os"

	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/handler"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/middleware"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
	"github.com/gofiber/fiber/v2"
)

func SetupRoutes(
	app *fiber.App,
	authHandler *handler.AuthHandler,
	authClient *client.AuthClient,
	persistenceClient *client.PersistenceClient,
	bidBookClient *client.BidBookClient,
	walletClient *client.WalletClient,
	notificationClient *client.NotificationClient,
	paymentClient *client.PaymentClient,
	orderHandler *handler.OrderHandler,
	orderClient *client.OrderClient,
	escrowClient *client.EscrowClient,
	disputeClient *client.DisputeClient,
	wsManager *priceflowws.Manager,
	wsHandler *handler.WSHandler,
	jwtSecret []byte,
) {
	app.Get("/health", handler.Health)

	// Auth
	app.Post("/auth/signup", authHandler.SignUp)
	app.Post("/auth/login", authHandler.Login)
	app.Post("/auth/refresh", authHandler.Refresh)
	app.Post("/auth/logout", authHandler.Logout)

	app.Get(
		"/auth/me",
		middleware.JWT(jwtSecret),
		authHandler.Me,
	)

	// Auctions
	auctionHandler := handler.NewAuctionHandler(persistenceClient)

	app.Post(
		"/auctions",
		middleware.JWT(jwtSecret),
		auctionHandler.CreateAuction,
	)

	app.Get(
		"/auctions",
		auctionHandler.ListAuctions,
	)

	app.Get(
		"/auctions/upcoming",
		auctionHandler.ListUpcoming,
	)

	app.Get(
		"/auctions/:id",
		auctionHandler.GetAuction,
	)

	// Bids
	bidHandler := handler.NewBidHandler(
		bidBookClient,
		persistenceClient,
		walletClient,
		notificationClient,
		wsManager,
	)

	app.Post(
		"/auctions/:id/bids",
		middleware.JWT(jwtSecret),
		bidHandler.PlaceBid,
	)

	app.Delete(
		"/auctions/:id/bids/:bid_id",
		middleware.JWT(jwtSecret),
		bidHandler.CancelBid,
	)

	app.Get(
		"/auctions/:id/bids/top",
		bidHandler.GetTopBid,
	)

	app.Get(
		"/auctions/:id/result",
		auctionHandler.GetAuctionResult,
	)

	// Wallet
	walletHandler := handler.NewWalletHandler(walletClient)

	app.Get(
		"/wallet",
		middleware.JWT(jwtSecret),
		walletHandler.GetWallet,
	)

	app.Get(
		"/wallet/holds",
		middleware.JWT(jwtSecret),
		walletHandler.GetActiveHolds,
	)

	app.Get(
		"/wallet/transactions",
		middleware.JWT(jwtSecret),
		walletHandler.GetTransactions,
	)

	// Payments
	paymentHandler := handler.NewPaymentHandler(paymentClient)

	app.Post(
		"/payments",
		middleware.JWT(jwtSecret),
		paymentHandler.CreatePayment,
	)

	app.Get(
		"/payments/:id",
		middleware.JWT(jwtSecret),
		paymentHandler.GetPayment,
	)

	app.Post(
		"/payments/:id/verify",
		middleware.JWT(jwtSecret),
		paymentHandler.VerifyPayment,
	)

	// Matches
	matchHandler := handler.NewMatchHandler(persistenceClient)

	app.Get(
		"/matches",
		matchHandler.ListMatches,
	)

	app.Get(
		"/matches/:id",
		matchHandler.GetMatch,
	)

	// Orders
	app.Get(
		"/orders",
		middleware.JWT(jwtSecret),
		orderHandler.ListMyOrders,
	)

	app.Get(
		"/orders/:id",
		middleware.JWT(jwtSecret),
		orderHandler.GetOrder,
	)

	app.Get(
		"/auctions/:id/order",
		middleware.JWT(jwtSecret),
		orderHandler.GetOrderByAuctionID,
	)

	app.Get(
		"/auctions/:id/escrow",
		middleware.JWT(jwtSecret),
		orderHandler.GetEscrowByAuctionID,
	)

	app.Patch(
		"/orders/:id/ship",
		middleware.JWT(jwtSecret),
		orderHandler.MarkShipped,
	)

	app.Patch(
		"/orders/:id/deliver",
		middleware.JWT(jwtSecret),
		orderHandler.MarkDelivered,
	)

	app.Post(
		"/orders/:id/confirm-order",
		middleware.JWT(jwtSecret),
		orderHandler.ConfirmOrder,
	)

	app.Post(
		"/orders/:id/confirm",
		middleware.JWT(jwtSecret),
		orderHandler.ConfirmReceipt,
	)

	// Buyer dispute creation
	disputeHandler := handler.NewDisputeHandler(disputeClient)

	app.Post(
		"/orders/:id/dispute",
		middleware.JWT(jwtSecret),
		disputeHandler.CreateDispute,
	)

	// ============================================================
	// ADMIN
	// ============================================================

	adminHandler := handler.NewAdminHandler(
		authClient,
		persistenceClient,
		bidBookClient,
		walletClient,
		orderClient,
		escrowClient,
		disputeClient,
		wsManager,
		os.Getenv("PLATFORM_WALLET_ID"),
	)

	// ============================================================
	// ADMIN — USERS
	// ============================================================

	app.Get(
		"/admin/users",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_VIEW"),
		adminHandler.ListUsers,
	)

	// ============================================================
	// ADMIN — AUCTIONS
	// ============================================================

	app.Get(
		"/admin/auctions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.ListAuctions,
	)

	app.Get(
		"/admin/auctions/:id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.GetAuctionDetails,
	)

	app.Get(
		"/admin/auctions/:id/bids",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.ListAuctionBids,
	)

	app.Get(
		"/admin/auctions/:id/timeline",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.ListAuctionTimeline,
	)

	app.Get(
		"/admin/auctions/:id/order",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.GetAuctionOrder,
	)

	app.Get(
		"/admin/auctions/:id/escrow",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_VIEW"),
		adminHandler.GetAuctionEscrow,
	)

	app.Post(
		"/admin/auctions/:id/cancel",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "AUCTION_MANAGE"),
		adminHandler.CancelAuction,
	)

	// ============================================================
	// ADMIN — FINANCIAL ANALYTICS
	// ============================================================

	app.Get(
		"/admin/analytics/financial",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "TRANSACTION_VIEW"),
		adminHandler.GetFinancialOverview,
	)

	// ============================================================
	// ADMIN — ORDERS
	// ============================================================

	app.Get(
		"/admin/orders",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ORDER_VIEW"),
		adminHandler.ListOrders,
	)

	app.Get(
		"/admin/orders/:id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ORDER_VIEW"),
		orderHandler.GetOrder,
	)

	app.Get(
		"/admin/orders/:id/dispute",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "DISPUTE_VIEW"),
		adminHandler.GetDisputeByOrderID,
	)

	// ============================================================
	// ADMIN — ESCROW
	// ============================================================

	app.Get(
		"/admin/escrows",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ESCROW_VIEW"),
		adminHandler.ListEscrows,
	)

	// ============================================================
	// ADMIN — DISPUTES
	// ============================================================

	app.Get(
		"/admin/disputes",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "DISPUTE_VIEW"),
		adminHandler.ListDisputes,
	)

	app.Get(
		"/admin/disputes/:id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "DISPUTE_VIEW"),
		adminHandler.GetDispute,
	)

	app.Patch(
		"/admin/disputes/:id/status",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "DISPUTE_MANAGE"),
		adminHandler.UpdateDisputeStatus,
	)

	app.Post(
		"/admin/disputes/:id/resolve",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "DISPUTE_RESOLVE"),
		adminHandler.ResolveDispute,
	)

	// ============================================================
	// ADMIN — WALLET & TRANSACTIONS
	// ============================================================

	app.Get(
		"/admin/wallet",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "WALLET_VIEW"),
		adminHandler.GetPlatformWallet,
	)

	app.Get(
		"/admin/wallet/transactions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "TRANSACTION_VIEW"),
		adminHandler.GetPlatformWalletTransactions,
	)

	// ============================================================
	// ADMIN — ROLES
	// ============================================================

	app.Get(
		"/admin/roles",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ROLE_VIEW"),
		adminHandler.ListRoles,
	)

	app.Post(
		"/admin/roles",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ROLE_MANAGE"),
		adminHandler.CreateRole,
	)

	app.Post(
		"/admin/roles/:id/permissions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ROLE_MANAGE"),
		adminHandler.AssignPermissionToRole,
	)

	app.Delete(
		"/admin/roles/:id/permissions/:permission_id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "ROLE_MANAGE"),
		adminHandler.RemovePermissionFromRole,
	)

	// ============================================================
	// ADMIN — PERMISSIONS
	// ============================================================

	app.Get(
		"/admin/permissions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "PERMISSION_VIEW"),
		adminHandler.ListPermissions,
	)

	// ============================================================
	// ADMIN — USER ROLE MANAGEMENT
	// ============================================================

	app.Post(
		"/admin/users/:id/roles",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_ROLE_MANAGE"),
		adminHandler.AssignRoleToUser,
	)

	app.Delete(
		"/admin/users/:id/roles/:role_id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_ROLE_MANAGE"),
		adminHandler.RemoveRoleFromUser,
	)

	// ============================================================
	// ADMIN — USER PERMISSION MANAGEMENT
	// ============================================================

	app.Post(
		"/admin/users/:id/permissions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_PERMISSION_MANAGE"),
		adminHandler.AssignPermissionToUser,
	)

	app.Delete(
		"/admin/users/:id/permissions/:permission_id",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_PERMISSION_MANAGE"),
		adminHandler.RemovePermissionFromUser,
	)

	app.Get(
		"/admin/users/:id/permissions",
		middleware.JWT(jwtSecret),
		middleware.Admin(authClient),
		middleware.RequirePermission(authClient, "USER_PERMISSION_VIEW"),
		adminHandler.GetUserPermissions,
	)

	// ============================================================
	// WEBSOCKET
	// ============================================================

	app.Get(
		"/ws",
		middleware.JWT(jwtSecret),
		handler.UpgradeCheck,
		wsHandler.HandleConnection(),
	)

	app.Get(
		"/ws/auctions/:id",
		middleware.JWT(jwtSecret),
		handler.UpgradeCheck,
		wsHandler.HandleConnection(),
	)

	// Notifications
notificationHandler := handler.NewNotificationHandler(notificationClient)

app.Get(
	"/notifications",
	middleware.JWT(jwtSecret),
	notificationHandler.GetNotifications,
)

app.Get(
	"/notifications/unread-count",
	middleware.JWT(jwtSecret),
	notificationHandler.GetUnreadCount,
)

app.Patch(
	"/notifications/:id/read",
	middleware.JWT(jwtSecret),
	notificationHandler.MarkNotificationRead,
)

app.Post(
	"/notifications/read-all",
	middleware.JWT(jwtSecret),
	notificationHandler.MarkAllNotificationsRead,
)
}