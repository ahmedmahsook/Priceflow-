package main

import (
	"context"
	"log"
	"net"
	"os"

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

	ctx := context.Background()

	pool, err := database.NewPool(ctx, databaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	walletConn, err := grpc.NewClient(
		walletAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to wallet service: %v", err)
	}
	defer walletConn.Close()

	walletClient := pb.NewWalletServiceClient(walletConn)

	escrowRepo := repository.NewEscrowRepository(pool)

	escrowService := service.NewEscrowService(
		escrowRepo,
		pool,
		walletClient,
	)

	escrowServer := server.NewEscrowServer(escrowService)

	listener, err := net.Listen("tcp", ":50055")
	if err != nil {
		log.Fatal(err)
	}

	grpcServer := grpc.NewServer()

	pb.RegisterEscrowServiceServer(grpcServer, escrowServer)

	log.Println("escrow service running on :50055")

	if err := grpcServer.Serve(listener); err != nil {
		log.Fatal(err)
	}
}