package main

import (
	"context"
	"log"
	"net"
	"os"
	"strconv"
	"time"

	"github.com/joho/godotenv"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/server"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/service"
)

func main() {
	_ = godotenv.Load()

	databaseURL := os.Getenv("ESCROW_DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("ESCROW_DATABASE_URL not set")
	}

	walletAddr := os.Getenv("WALLET_SERVICE_ADDR")
	if walletAddr == "" {
		walletAddr = "localhost:50054"
	}

	platformWalletID := os.Getenv("PLATFORM_WALLET_ID")
	if platformWalletID == "" {
		log.Fatal("PLATFORM_WALLET_ID not set")
	}

	platformFeePercentStr := os.Getenv("PLATFORM_FEE_PERCENT")
	if platformFeePercentStr == "" {
		platformFeePercentStr = "2"
	}

	platformFeePercent, err := strconv.ParseInt(
		platformFeePercentStr,
		10,
		64,
	)
	if err != nil || platformFeePercent < 0 {
		log.Fatalf(
			"invalid PLATFORM_FEE_PERCENT: %v",
			err,
		)
	}

	protectionPeriodStr := os.Getenv("ESCROW_PROTECTION_PERIOD")
	if protectionPeriodStr == "" {
		protectionPeriodStr = "168h"
	}

	protectionPeriod, err := time.ParseDuration(
		protectionPeriodStr,
	)
	if err != nil {
		log.Fatalf(
			"invalid ESCROW_PROTECTION_PERIOD: %v",
			err,
		)
	}

	ctx := context.Background()

	pool, err := database.NewPool(
		ctx,
		databaseURL,
	)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	walletConn, err := grpc.NewClient(
		walletAddr,
		grpc.WithTransportCredentials(
			insecure.NewCredentials(),
		),
	)
	if err != nil {
		log.Fatalf(
			"failed to connect to wallet service: %v",
			err,
		)
	}
	defer walletConn.Close()

	walletClient := pb.NewWalletServiceClient(
		walletConn,
	)

	escrowRepo := repository.NewEscrowRepository(
		pool,
	)

	escrowService := service.NewEscrowService(
		escrowRepo,
		pool,
		walletClient,
		protectionPeriod,
		platformFeePercent,
		platformWalletID,
	)

	go func() {
		ticker := time.NewTicker(10 * time.Second)
		defer ticker.Stop()

		for {
			select {
			case <-ticker.C:
	escrowService.ProcessExpiredSettlements(ctx)
	escrowService.ProcessPendingRefunds(ctx)

			case <-ctx.Done():
				return
			}
		}
	}()

	escrowServer := server.NewEscrowServer(
		escrowService,
	)

	listener, err := net.Listen(
		"tcp",
		":50055",
	)
	if err != nil {
		log.Fatal(err)
	}

	grpcServer := grpc.NewServer()

	pb.RegisterEscrowServiceServer(
		grpcServer,
		escrowServer,
	)

	log.Println(
		"escrow service running on :50055",
	)

	if err := grpcServer.Serve(listener); err != nil {
		log.Fatal(err)
	}
}