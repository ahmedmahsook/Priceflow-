package main

import (
	"context"
	"log"
	"net"
	"os"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/joho/godotenv"
	"google.golang.org/grpc"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/server"
	"github.com/ahmedmahsook/priceflow/services/auth-service/internal/service"
)

func main() {
	_ = godotenv.Load()
	ctx := context.Background()

	dbURL := os.Getenv("AUTH_DATABASE_URL")
	if dbURL == "" {
		log.Fatal("AUTH_DATABASE_URL not set")
	}

	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET not set")
	}

	pool, err := pgxpool.New(ctx, dbURL)
	if err != nil {
		log.Fatalf("failed to create auth db pool: %v", err)
	}
	defer pool.Close()

	if err := pool.Ping(ctx); err != nil {
		log.Fatalf("failed to connect to auth db: %v", err)
	}

	userRepo := repository.NewUserRepository(pool)
	refreshTokenRepo := repository.NewRefreshTokenRepository(pool)
	rbacRepo := repository.NewRBACRepository(pool)

	authService := service.NewAuthService(
		userRepo,
		refreshTokenRepo,
		pool,
		[]byte(jwtSecret),
	)

	rbacService := service.NewRBACService(rbacRepo)

	authServer := server.NewServer(
		authService,
		rbacService,
		[]byte(jwtSecret),
	)

	lis, err := net.Listen("tcp", ":50053")
	if err != nil {
		log.Fatalf("failed to listen: %v", err)
	}

	grpcServer := grpc.NewServer()

	pb.RegisterAuthServiceServer(
		grpcServer,
		authServer,
	)

	log.Println("Auth Service listening on :50053")

	if err := grpcServer.Serve(lis); err != nil {
		log.Fatalf("failed to serve: %v", err)
	}
}