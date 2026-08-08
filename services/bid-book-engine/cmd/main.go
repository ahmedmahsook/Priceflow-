package main

import (
	"log"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-book-engine/internal/server"
	"github.com/ahmedmahsook/priceflow/services/bid-book-engine/internal/service"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

func main() {
	persistAddr := os.Getenv("PERSISTENCE_SERVICE_ADDR")
	if persistAddr == "" {
		persistAddr = "localhost:50052" // local dev fallback
	}

	persistConn, err := grpc.NewClient(persistAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatalf("failed to connect to persistence service: %v", err)
	}
	defer persistConn.Close()

	persistClient := pb.NewPersistenceServiceClient(persistConn)

	lis, err := net.Listen("tcp", ":50051")
	if err != nil {
		log.Fatalf("failed to listen: %v", err)
	}

	grpcServer := grpc.NewServer()
	srv := &server.Server{
		Book:              service.NewBidBook("item1", time.Now().Add(2*time.Minute)),
		PersistenceClient: persistClient,
	}
	pb.RegisterBidBookEngineServer(grpcServer, srv)

	go func() {
		log.Println("Bid Book Engine listening on :50051")
		if err := grpcServer.Serve(lis); err != nil {
			log.Fatalf("failed to serve: %v", err)
		}
	}()

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	<-sigCh

	log.Println("Shutdown signal received, stopping gracefully...")
	grpcServer.GracefulStop()
	log.Println("Server stopped cleanly")
}