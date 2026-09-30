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

	escrowAddr := os.Getenv("ESCROW_SERVICE_ADDR")
	if escrowAddr == "" {
		escrowAddr = "localhost:50055"
	}

	walletAddr := os.Getenv("WALLET_SERVICE_ADDR")
	if walletAddr == "" {
		walletAddr = "localhost:50054"
	}

	orderAddr := os.Getenv("ORDER_SERVICE_ADDR")
	if orderAddr == "" {
		orderAddr = "localhost:50052"
	}

	notificationAddr := os.Getenv("NOTIFICATION_SERVICE_ADDR")
	if notificationAddr == "" {
		notificationAddr = "localhost:50057"
	}

	bidBookConn, err := grpc.NewClient(
		bidBookAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to bid book engine: %v", err)
	}
	defer bidBookConn.Close()

	persistConn, err := grpc.NewClient(
		persistAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to persistence service: %v", err)
	}
	defer persistConn.Close()

	escrowConn, err := grpc.NewClient(
		escrowAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to escrow service: %v", err)
	}
	defer escrowConn.Close()

	walletConn, err := grpc.NewClient(
		walletAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to wallet service: %v", err)
	}
	defer walletConn.Close()

	orderConn, err := grpc.NewClient(
		orderAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to order service: %v", err)
	}
	defer orderConn.Close()

	notificationConn, err := grpc.NewClient(
		notificationAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to notification service: %v", err)
	}
	defer notificationConn.Close()

	matcher := service.NewMatcher(
		pb.NewBidBookEngineClient(bidBookConn),
		pb.NewPersistenceServiceClient(persistConn),
		pb.NewEscrowServiceClient(escrowConn),
		pb.NewWalletServiceClient(walletConn),
		pb.NewOrderServiceClient(orderConn),
		pb.NewNotificationServiceClient(notificationConn),
	)

	ticker := time.NewTicker(5 * time.Second)
	defer ticker.Stop()

	log.Println("Matching Service started, ticking every 5s")

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)

	for {
		select {
		case <-ticker.C:
			ctx, cancel := context.WithTimeout(
				context.Background(),
				10*time.Second,
			)

			matcher.CheckAndOpenAuctions(ctx)
			matcher.CheckAndCloseAuctions(ctx)
			matcher.CheckAndRecoverClosedAuctions(ctx)

			cancel()

		case <-sigCh:
			log.Println("Shutdown signal received, stopping cleanly")
			return
		}
	}
}