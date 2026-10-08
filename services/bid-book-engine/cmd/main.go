package main

import (
	"context"
	"log"
	"net"
	"net/http"
	_ "net/http/pprof"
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
		persistAddr = "127.0.0.1:50052" // local dev fallback
	}

	persistConn, err := grpc.NewClient(
		persistAddr,
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatalf("failed to connect to persistence service: %v", err)
	}
	defer persistConn.Close()

	persistClient := pb.NewPersistenceServiceClient(persistConn)

	srv := &server.Server{
		Books:             make(map[string]*service.BidBook),
		PersistenceClient: persistClient,
	}

	// Recover persisted bid books before accepting requests.
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := srv.RecoverBooks(ctx); err != nil {
		log.Fatalf("failed to recover bid books: %v", err)
	}

	log.Println("Bid books recovered successfully")

	lis, err := net.Listen("tcp", ":50051")
	if err != nil {
		log.Fatalf("failed to listen: %v", err)
	}

	grpcServer := grpc.NewServer()
	pb.RegisterBidBookEngineServer(grpcServer, srv)

	go func() {
		log.Println("Bid Book Engine listening on :50051")
		if err := grpcServer.Serve(lis); err != nil {
			log.Fatalf("failed to serve: %v", err)
		}
	}()

	// pprof HTTP server for performance and memory profiling.
	go func() {
		log.Println("pprof listening on :6060")
		if err := http.ListenAndServe(":6060", nil); err != nil {
			log.Printf("pprof server stopped: %v", err)
		}
	}()

	sigCh := make(chan os.Signal, 1)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	<-sigCh

	log.Println("Shutdown signal received, stopping gracefully...")
	grpcServer.GracefulStop()
	log.Println("Server stopped cleanly")
}