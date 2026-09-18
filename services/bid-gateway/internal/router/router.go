package router

import (
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/handler"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/middleware"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
	"github.com/gofiber/fiber/v2"
	"os"
)

func SetupRoutes(
	app *fiber.App,
	authHandler *handler.AuthHandler,
	authClient *client.AuthClient,
	persistenceClient *client.PersistenceClient,
	bidBookClient *client.BidBookClient,
	walletClient *client.WalletClient,
	orderHandler *handler.OrderHandler,
	orderClient *client.OrderClient,
	escrowClient *client.EscrowClient,
	disputeClient *client.DisputeClient,
	wsManager *priceflowws.Manager,
	wsHandler *handler.WSHandler,
	jwtSecret []byte,
) {
	app.Get("/health", handler.Health)

	app.Post("/auth/signup", authHandler.SignUp)
	app.Post("/auth/login", authHandler.Login)
	app.Post("/auth/refresh", authHandler.Refresh)
	app.Post("/auth/logout", authHandler.Logout)

	app.Get(
		"/auth/me",
		middleware.JWT(jwtSecret),
		handler.Me,
	)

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

	bidHandler := handler.NewBidHandler(
		bidBookClient,
		persistenceClient,
		walletClient,
		wsManager,
	)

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
		"/orders/:id",
		middleware.JWT(jwtSecret),
		orderHandler.GetOrder,
	)

	app.Get(
		"/auctions/:id/order",
		middleware.JWT(jwtSecret),
		orderHandler.GetOrderByAuctionID,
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

	// Admin
adminHandler := handler.NewAdminHandler(
	authClient,
	persistenceClient,
	walletClient,
	orderClient,
	escrowClient,
	disputeClient,
	os.Getenv("PLATFORM_WALLET_ID"),
)

	app.Get(
		"/admin/users",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.ListUsers,
	)

	app.Get(
		"/admin/auctions",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.ListAuctions,
	)

	app.Post(
		"/admin/auctions/:id/cancel",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.CancelAuction,
	)

	// Admin dispute management
	app.Get(
		"/admin/disputes/:id",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.GetDispute,
	)

	app.Get(
		"/admin/orders/:id/dispute",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.GetDisputeByOrderID,
	)

	app.Patch(
		"/admin/disputes/:id/status",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.UpdateDisputeStatus,
	)

	app.Post(
		"/admin/disputes/:id/resolve",
		middleware.JWT(jwtSecret),
		middleware.Admin(),
		adminHandler.ResolveDispute,
	)

	// WebSocket
	app.Get(
		"/ws/auctions/:id",
		middleware.JWT(jwtSecret),
		handler.UpgradeCheck,
		wsHandler.HandleConnection(),
	)
	app.Get(
	"/admin/wallet",
	middleware.JWT(jwtSecret),
	middleware.Admin(),
	adminHandler.GetPlatformWallet,
)
app.Get(
	"/admin/wallet/transactions",
	middleware.JWT(jwtSecret),
	middleware.Admin(),
	adminHandler.GetPlatformWalletTransactions,
)
app.Get(
	"/admin/escrows",
	middleware.JWT(jwtSecret),
	middleware.Admin(),
	adminHandler.ListEscrows,
)
app.Get(
	"/admin/disputes",
	middleware.JWT(jwtSecret),
	middleware.Admin(),
	adminHandler.ListDisputes,
)
app.Get(
    "/admin/orders",
    middleware.JWT(jwtSecret),
    middleware.Admin(),
    adminHandler.ListOrders,
)
}