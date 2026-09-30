package main

import (
	"context"
	"log"
	"net"

	"github.com/jackc/pgx/v5/pgxpool"
	"google.golang.org/grpc"

	gen "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/config"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/provider"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/server"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/service"
)

func main() {
	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()

	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		log.Fatal(err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatal(err)
	}

	paymentRepo := repository.NewPaymentRepository(pool)

	walletConn, err := grpc.Dial(
		cfg.WalletServiceAddr,
		grpc.WithInsecure(),
	)
	if err != nil {
		log.Fatal(err)
	}
	defer walletConn.Close()

	walletClient := gen.NewWalletServiceClient(walletConn)

	razorpayProvider := provider.NewRazorpayProvider(
		cfg.RazorpayKeyID,
		cfg.RazorpayKeySecret,
	)

	paymentService := service.NewPaymentService(
		paymentRepo,
		walletClient,
	)

	paymentServer := server.NewPaymentServer(
		paymentService,
		razorpayProvider,
	)

	grpcServer := grpc.NewServer()

	gen.RegisterPaymentServiceServer(
		grpcServer,
		paymentServer,
	)

	listener, err := net.Listen("tcp", ":"+cfg.Port)
	if err != nil {
		log.Fatal(err)
	}

	log.Printf("payment service listening on :%s", cfg.Port)

	if err := grpcServer.Serve(listener); err != nil {
		log.Fatal(err)
	}
}