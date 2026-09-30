package main

import (
	"context"
	"log"
	"net"
	"os"

	"github.com/joho/godotenv"
	"google.golang.org/grpc"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/repository"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/server"
	"github.com/ahmedmahsook/priceflow/services/notification-service/internal/service"
)

func main() {
	_ = godotenv.Load()

	databaseURL := os.Getenv("NOTIFICATION_DATABASE_URL")
	if databaseURL == "" {
		log.Fatal("NOTIFICATION_DATABASE_URL not set")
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

	notificationRepo := repository.NewNotificationRepository(
		pool,
	)

	notificationService := service.NewNotificationService(
		notificationRepo,
	)

	notificationServer := server.NewNotificationServer(
		notificationService,
	)

	listener, err := net.Listen(
		"tcp",
		":50057",
	)
	if err != nil {
		log.Fatal(err)
	}

	grpcServer := grpc.NewServer()

	pb.RegisterNotificationServiceServer(
		grpcServer,
		notificationServer,
	)

	log.Println(
		"notification service running on :50057",
	)

	if err := grpcServer.Serve(listener); err != nil {
		log.Fatal(err)
	}
}