package main

import (
	"context"
	"log"
	"os"
	"os/signal"
	"syscall"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/matching-service/internal/service"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

func main() {
	bidBookAddr := os.Getenv("BID_BOOK_ENGINE_ADDR")
	if bidBookAddr == "" {
		bidBookAddr = "localhost:50051"
	}

	persistAddr := os.Getenv("PERSISTENCE_SERVICE_ADDR")
	if persistAddr == "" {
		persistAddr = "localhost:50052"
	}

	bidBookConn, err := grpc.NewClient(bidBookAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatalf("failed to connect to bid book engine: %v", err)
	}
	defer bidBookConn.Close()

	persistConn, err := grpc.NewClient(persistAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatalf("failed to connect to persistence service: %v", err)
	}
	defer persistConn.Close()

	matcher := service.NewMatcher(
		pb.NewBidBookEngineClient(bidBookConn),
		pb.NewPersistenceServiceClient(persistConn),
	)

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	log.Println("Matching Service started, ticking every 5s")

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	for {
		select {
		case <-ticker.C:
			ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
			matcher.CheckAndCloseAuctions(ctx)
			cancel()
		case <-sigCh:
			log.Println("Shutdown signal received, stopping cleanly")
			return
		}
	}
}