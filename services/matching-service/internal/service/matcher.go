package service

import (
	"context"
	"log"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/google/uuid"
"google.golang.org/protobuf/types/known/timestamppb"
)

type Matcher struct {
	bidBookClient  pb.BidBookEngineClient
	persistClient  pb.PersistenceServiceClient
}

func NewMatcher(bidBookClient pb.BidBookEngineClient, persistClient pb.PersistenceServiceClient) *Matcher {
	return &Matcher{
		bidBookClient: bidBookClient,
		persistClient: persistClient,
	}
}

func (m *Matcher) CheckAndCloseAuctions(ctx context.Context) {
	resp, err := m.persistClient.ListActiveAuctions(ctx, &pb.ListActiveAuctionsRequest{})
	if err != nil {
		log.Printf("failed to list active auctions: %v", err)
		return
	}

	for _, auction := range resp.Auctions {
		m.processAuction(ctx, auction)
	}
}

func (m *Matcher) processAuction(ctx context.Context, auction *pb.Auction) {
	closesAt := auction.ClosesAt.AsTime()
	if closesAt.After(time.Now()) {
		return // not closed yet, skip
	}

	closeResp, err := m.bidBookClient.CloseAuction(ctx, &pb.CloseAuctionRequest{
		ItemId:          auction.Id,
		ExpectedCloseAt: auction.ClosesAt,
	})
	if err != nil {
		log.Printf("failed to close auction %s: %v", auction.Id, err)
		return
	}

	if !closeResp.Closed {
		log.Printf("auction %s not closed: %s", auction.Id, closeResp.Reason)
		return
	}

	topResp, err := m.bidBookClient.GetTopBid(ctx, &pb.GetTopBidRequest{ItemId: auction.Id})
	if err != nil {
		log.Printf("failed to get top bid for %s: %v", auction.Id, err)
		return
	}

	if !topResp.HasBids {
		log.Printf("auction %s closed with no bids", auction.Id)
		return
	}

	_, err = m.persistClient.SaveMatch(ctx, &pb.SaveMatchRequest{
		Match: &pb.Match{
			MatchId:      uuid.NewString(),
			ItemId:    auction.Id,
			WinningBidId: topResp.TopBid.BidId,
			MatchedAt:    timestamppb.Now(),
		},
	})
	if err != nil {
		log.Printf("failed to save match for auction %s: %v", auction.Id, err)
		return
	}

	log.Printf("auction %s matched — winner %s at price %d", auction.Id, topResp.TopBid.BidId, topResp.TopBid.Price)
}