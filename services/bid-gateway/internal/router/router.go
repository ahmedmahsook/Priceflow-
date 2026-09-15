package router

import (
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

	adminHandler := handler.NewAdminHandler(authClient, persistenceClient)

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

	app.Get(
		"/ws/auctions/:id",
		middleware.JWT(jwtSecret),
		handler.UpgradeCheck,
		wsHandler.HandleConnection(),
	)
}