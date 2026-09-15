package main

import (
	"context"
	"log"
	"time"

	"github.com/ahmedmahsook/priceflow/proto/gen"

	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/protobuf/types/known/timestamppb"
)

func main() {
	conn, err := grpc.NewClient("localhost:50052", grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatal("failed to connect:", err)
	}
	defer conn.Close()

	client := gen.NewPersistenceServiceClient(conn)

	bid := &gen.Bid{
		BidId:       "test-bid-002",
		BidderId:    "bidder-001",
		ItemId:      "item-001",
		Price:       2000,
		Status:      gen.BidStatus_BID_STATUS_ACTIVE,
		SequenceNo:  1,
		SubmittedAt: timestamppb.Now(),
	}

	event := &gen.Event{
		EventId:   "223e4567-e89b-12d3-a456-426614174001",
		EventType: "BID_PLACED",
		BidId:     "test-bid-002",
		Payload:   []byte(`{}`),
		CreatedAt: time.Now().Format(time.RFC3339),
	}

	resp, err := client.SaveBid(context.Background(), &gen.SaveBidRequest{
		Bid:   bid,
		Event: event,
	})
	if err != nil {
		log.Fatal("SaveBid call failed:", err)
	}

	log.Printf("Success: %v, Error: %s", resp.Success, resp.Error)
}
