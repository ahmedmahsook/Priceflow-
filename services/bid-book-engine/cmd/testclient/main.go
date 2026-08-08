package main

import (
    "context"
    "log"

    "google.golang.org/grpc"
    "google.golang.org/grpc/credentials/insecure"

    bidbookpb "github.com/ahmedmahsook/priceflow/proto/gen"
    commonpb "github.com/ahmedmahsook/priceflow/proto/gen"
)

func main() {
    conn, err := grpc.NewClient("localhost:50051", grpc.WithTransportCredentials(insecure.NewCredentials()))
    if err != nil {
        log.Fatalf("failed to connect: %v", err)
    }
    defer conn.Close()

    client := bidbookpb.NewBidBookEngineClient(conn)

    placeResp, err := client.PlaceBid(context.Background(), &bidbookpb.PlaceBidRequest{
        Bid: &commonpb.Bid{
            BidId:    "b2",
            BidderId: "u2",
            ItemId:   "item1",
            Price:    200,
        },
    })
    if err != nil {
        log.Fatalf("PlaceBid failed: %v", err)
    }
    log.Printf("Placed: Accepted=%v IsTopBid=%v CurrentHighest=%d", placeResp.Accepted, placeResp.IsTopBid, placeResp.CurrentHighestPrice)

    cancelResp, err := client.CancelBid(context.Background(), &bidbookpb.CancelBidRequest{
        BidId: "b2",
    })
    if err != nil {
        log.Fatalf("CancelBid failed: %v", err)
    }
    log.Printf("Cancelled: %v", cancelResp.Cancelled)
}