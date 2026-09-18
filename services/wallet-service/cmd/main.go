package main

import (
	"context"
	"log"
	"net"
	"os"

	"github.com/joho/godotenv"
	"google.golang.org/grpc"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/server"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/service"
)

func main() {
	_ = godotenv.Load()

	databaseURL := os.Getenv("WALLET_DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("WALLET_DATABASE_URL not set")
	}
	platformWalletID := os.Getenv("PLATFORM_WALLET_ID")
if platformWalletID == "" {
	log.Fatal("PLATFORM_WALLET_ID not set")
}

	ctx := context.Background()

	pool, err := database.NewPool(ctx, databaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	walletRepo := repository.NewWalletRepository(pool)
	transactionRepo := repository.NewTransactionRepository(pool)

	walletService := service.NewWalletService(
	walletRepo,
	transactionRepo,
	pool,
	platformWalletID,
)
	walletServer := server.NewWalletServer(walletService)

	listener, err := net.Listen("tcp", ":50054")
	if err != nil {
		log.Fatal(err)
	}

	grpcServer := grpc.NewServer()

	pb.RegisterWalletServiceServer(grpcServer, walletServer)

	log.Println("wallet service running on :50054")

	if err := grpcServer.Serve(listener); err != nil {
		log.Fatal(err)
	}
}