package main

import (
	"log"
	"os"

	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/client"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/handler"
	"github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/router"
	priceflowws "github.com/ahmedmahsook/priceflow/services/bid-gateway/internal/websocket"
	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/joho/godotenv"
)

func main() {
	_ = godotenv.Load()

	app := fiber.New()

	app.Use(cors.New(cors.Config{
		AllowOrigins:     "http://localhost:5173,http://localhost:8080",
		AllowHeaders:     "Origin, Content-Type, Accept, Authorization",
		AllowMethods:     "GET,POST,PATCH,DELETE,OPTIONS",
		AllowCredentials: true,
	}))

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET not set")
	}

	authClient, err := client.NewAuthClient(
		getEnv("AUTH_SERVICE_ADDR", "localhost:50053"),
	)
	if err != nil {
		log.Fatalf("failed to connect to auth service: %v", err)
	}
	defer authClient.Close()

	persistenceClient, err := client.NewPersistenceClient(
		getEnv("PERSISTENCE_SERVICE_ADDR", "localhost:50052"),
	)
	if err != nil {
		log.Fatalf("failed to connect to persistence service: %v", err)
	}
	defer persistenceClient.Close()

	bidBookClient, err := client.NewBidBookClient(
		getEnv("BID_BOOK_ENGINE_ADDR", "localhost:50051"),
	)
	if err != nil {
		log.Fatalf("failed to connect to bid book service: %v", err)
	}
	defer bidBookClient.Close()

	walletClient, err := client.NewWalletClient(
		getEnv("WALLET_SERVICE_ADDR", "localhost:50054"),
	)
	if err != nil {
		log.Fatalf("failed to connect to wallet service: %v", err)
	}
	defer walletClient.Close()

	paymentClient, err := client.NewPaymentClient(
		getEnv("PAYMENT_SERVICE_ADDR", "localhost:50056"),
	)
	if err != nil {
		log.Fatalf("failed to connect to payment service: %v", err)
	}
	defer paymentClient.Close()

	orderClient, err := client.NewOrderClient(
		getEnv("ORDER_SERVICE_ADDR", "localhost:50052"),
	)
	if err != nil {
		log.Fatalf("failed to connect to order service: %v", err)
	}
	defer orderClient.Close()

	disputeClient, err := client.NewDisputeClient(
		getEnv("DISPUTE_SERVICE_ADDR", "localhost:50052"),
	)
	if err != nil {
		log.Fatalf("failed to connect to dispute service: %v", err)
	}
	defer disputeClient.Close()

	escrowClient, err := client.NewEscrowClient(
		getEnv("ESCROW_SERVICE_ADDR", "localhost:50055"),
	)
	if err != nil {
		log.Fatalf("failed to connect to escrow service: %v", err)
	}
	defer escrowClient.Close()

	notificationClient, err := client.NewNotificationClient(
		getEnv("NOTIFICATION_SERVICE_ADDR", "localhost:50057"),
	)
	if err != nil {
		log.Fatalf("failed to connect to notification service: %v", err)
	}
	defer notificationClient.Close()

	authHandler := handler.NewAuthHandler(authClient)

	wsManager := priceflowws.NewManager()
	wsHandler := handler.NewWSHandler(wsManager)

	orderHandler := handler.NewOrderHandler(
		orderClient,
		escrowClient,
		authClient,
		wsManager,
	)

	router.SetupRoutes(
		app,
		authHandler,
		authClient,
		persistenceClient,
		bidBookClient,
		walletClient,
		notificationClient,
		paymentClient,
		orderHandler,
		orderClient,
		escrowClient,
		disputeClient,
		wsManager,
		wsHandler,
		[]byte(jwtSecret),
	)

	port := getEnv("BID_GATEWAY_PORT", "8081")

	log.Printf("bid gateway running on :%s", port)

	if err := app.Listen(":" + port); err != nil {
		log.Fatal(err)
	}
}

func getEnv(key string, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}