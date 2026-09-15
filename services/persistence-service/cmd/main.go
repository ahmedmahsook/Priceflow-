package main

import (
	"context"
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/handler"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"

	"google.golang.org/grpc"
)

func main() {
	ctx := context.Background()

	dbURL := os.Getenv("DATABASE_URL")
	if dbURL == "" {
		dbURL = "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable" // local dev fallback
	}

	pool, err := database.Connect(ctx, dbURL)
	if err != nil {
		log.Fatal("failed to connect to db:", err)
	}
	defer pool.Close()

	auctionService := service.NewAuctionService(pool)
	bidService := service.NewBidService(pool)
	matchService := service.NewMatchService(pool)
	eventRepo := repository.NewEventRepository(pool)
	eventService := service.NewEventService(eventRepo)
	server := handler.NewServer(
		bidService,
		matchService,
		auctionService,
		eventService,
	)

	grpcServer := grpc.NewServer()
	gen.RegisterPersistenceServiceServer(grpcServer, server)

	listener, err := net.Listen("tcp", ":50052")
	if err != nil {
		log.Fatal("failed to listen:", err)
	}

	go func() {
		log.Println("Persistence Service listening on :50052")
		if err := grpcServer.Serve(listener); err != nil {
			log.Fatal("server error:", err)
		}
	}()

	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, os.Interrupt, syscall.SIGTERM)
	<-sigChan

	log.Println("Shutdown signal received")
	grpcServer.GracefulStop()
	log.Println("Server stopped cleanly")
}
