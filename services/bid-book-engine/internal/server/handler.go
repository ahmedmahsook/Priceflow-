package server

import (
	"context"
	"encoding/json"
	"log"
	"sync"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-book-engine/internal/service"

	"github.com/google/uuid"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type Server struct {
	pb.UnimplementedBidBookEngineServer
	Books             map[string]*service.BidBook
	BooksMu           sync.RWMutex
	PersistenceClient pb.PersistenceServiceClient
}

func bidToProto(b *service.Bid) *pb.Bid {
	return &pb.Bid{
		BidId:       b.BidID,
		BidderId:    b.BidderID,
		ItemId:      b.ItemID,
		Price:       b.Price,
		Status:      bidStatusToProto(b.Status),
		SequenceNo:  b.SequenceNo,
		SubmittedAt: timestamppb.New(b.SubmittedAt),
	}
}

func bidStatusToProto(status service.BidStatus) pb.BidStatus {
	switch status {
	case service.BidStatusActive:
		return pb.BidStatus_BID_STATUS_ACTIVE
	case service.BidStatusMatched:
		return pb.BidStatus_BID_STATUS_MATCHED
	case service.BidStatusReleased:
		return pb.BidStatus_BID_STATUS_RELEASED
	case service.BidStatusCancelled:
		return pb.BidStatus_BID_STATUS_CANCELLED
	default:
		return pb.BidStatus_BID_STATUS_UNSPECIFIED
	}
}

func (s *Server) getBook(itemID string) (*service.BidBook, bool) {
	s.BooksMu.RLock()
	defer s.BooksMu.RUnlock()

	book, exists := s.Books[itemID]
	return book, exists
}

// PlaceBid places a bid using an atomic BidBook operation.
func (s *Server) PlaceBid(
	ctx context.Context,
	req *pb.PlaceBidRequest,
) (*pb.PlaceBidResponse, error) {
	if req == nil || req.Bid == nil || req.Bid.Price <= 0 {
		return &pb.PlaceBidResponse{Accepted: false}, nil
	}

	book, exists := s.getBook(req.Bid.ItemId)
	if !exists {
		return &pb.PlaceBidResponse{Accepted: false}, nil
	}

	bid := &service.Bid{
		BidID:    req.Bid.BidId,
		BidderID: req.Bid.BidderId,
		ItemID:   req.Bid.ItemId,
		Price:    req.Bid.Price,
	}

	// Validation, highest-bid comparison, status update,
	// heap insertion and auction extension happen under one lock.
	result := book.TryPlaceBid(bid, time.Now())

	if !result.Accepted {
		return &pb.PlaceBidResponse{
			Accepted:            false,
			CurrentHighestPrice: result.CurrentHighestPrice,
		}, nil
	}

	// Persist the new bid asynchronously.
	go s.persistBid(result.YourBid)

	// Persist the extended auction closing time.
	if result.Extended {
		go s.persistAuctionCloseTime(
			req.Bid.ItemId,
			result.ClosesAt,
		)
	}

	var outbidBidProto *pb.Bid

	if result.OutbidBid != nil {
		outbidBidProto = bidToProto(result.OutbidBid)
	}

	return &pb.PlaceBidResponse{
		Accepted:            true,
		YourBid:             bidToProto(result.YourBid),
		IsTopBid:            true,
		CurrentHighestPrice: result.CurrentHighestPrice,
		ClosesAt:            timestamppb.New(result.ClosesAt),
		OutbidBid:           outbidBidProto,
	}, nil
}

func (s *Server) persistBid(bid *service.Bid) {
	protoBid := &pb.Bid{
		BidId:       bid.BidID,
		BidderId:    bid.BidderID,
		ItemId:      bid.ItemID,
		Price:       bid.Price,
		Status:      bidStatusToProto(bid.Status),
		SequenceNo:  bid.SequenceNo,
		SubmittedAt: timestamppb.New(bid.SubmittedAt),
	}

	payload, err := json.Marshal(map[string]any{
		"bidder_id":    bid.BidderID,
		"price":        bid.Price,
		"submitted_at": bid.SubmittedAt,
		"sequence_no":  bid.SequenceNo,
	})
	if err != nil {
		log.Printf("failed to marshal bid %s payload: %v", bid.BidID, err)
		return
	}

	event := &pb.Event{
		EventId:   uuid.NewString(),
		EventType: "BID_PLACED",
		BidId:     bid.BidID,
		AuctionId: bid.ItemID,
		Payload:   payload,
		CreatedAt: time.Now().Format(time.RFC3339Nano),
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	resp, err := s.PersistenceClient.SaveBid(ctx, &pb.SaveBidRequest{
		Bid:   protoBid,
		Event: event,
	})
	if err != nil {
		log.Printf("persistence call failed for bid %s: %v", bid.BidID, err)
		return
	}

	if !resp.Success {
		log.Printf("persistence rejected bid %s: %s", bid.BidID, resp.Error)
	}
}

func (s *Server) CancelBid(
	ctx context.Context,
	req *pb.CancelBidRequest,
) (*pb.CancelBidResponse, error) {
	s.BooksMu.RLock()
	book, exists := s.Books[req.ItemId]
	s.BooksMu.RUnlock()

	if !exists {
		return &pb.CancelBidResponse{Cancelled: false}, nil
	}

	bid, ok := book.Find(req.BidId)
	if !ok {
		return &pb.CancelBidResponse{Cancelled: false}, nil
	}

	if bid.BidderID != req.BidderId {
		return &pb.CancelBidResponse{Cancelled: false}, nil
	}

	book.SafeRemove(bid)

	go s.persistCancel(bid)

	return &pb.CancelBidResponse{
		Cancelled: true,
		Bid:       bidToProto(bid),
	}, nil
}

func (s *Server) persistCancel(bid *service.Bid) {
	event := &pb.Event{
		EventId:   uuid.NewString(),
		EventType: "BID_CANCELLED",
		BidId:     bid.BidID,
		AuctionId: bid.ItemID,
		Payload:   []byte(`{}`),
		CreatedAt: time.Now().Format(time.RFC3339Nano),
	}

	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	resp, err := s.PersistenceClient.UpdateBidStatus(ctx, &pb.UpdateBidStatusRequest{
		BidId:  bid.BidID,
		Status: pb.BidStatus_BID_STATUS_CANCELLED,
		Event:  event,
	})
	if err != nil {
		log.Printf("persistence cancel call failed for bid %s: %v", bid.BidID, err)
		return
	}

	if !resp.Success {
		log.Printf("persistence rejected cancel for bid %s: %s", bid.BidID, resp.Error)
	}
}

func (s *Server) GetTopBid(
	ctx context.Context,
	req *pb.GetTopBidRequest,
) (*pb.GetTopBidResponse, error) {
	s.BooksMu.RLock()
	book, exists := s.Books[req.ItemId]
	s.BooksMu.RUnlock()

	if !exists {
		return &pb.GetTopBidResponse{HasBids: false}, nil
	}

	top := book.Top()
	if top == nil {
		return &pb.GetTopBidResponse{HasBids: false}, nil
	}

	return &pb.GetTopBidResponse{
		TopBid:  bidToProto(top),
		HasBids: true,
	}, nil
}

func (s *Server) CloseAuction(
	ctx context.Context,
	req *pb.CloseAuctionRequest,
) (*pb.CloseAuctionResponse, error) {
	s.BooksMu.RLock()
	book, exists := s.Books[req.ItemId]
	s.BooksMu.RUnlock()

	if !exists {
		return &pb.CloseAuctionResponse{
			Closed: false,
			Reason: "auction not found",
		}, nil
	}

	closed, alreadyClosed, reason := book.SafeClose(req.ExpectedCloseAt.AsTime())

	return &pb.CloseAuctionResponse{
		Closed:        closed,
		AlreadyClosed: alreadyClosed,
		Reason:        reason,
	}, nil
}

func (s *Server) persistAuctionCloseTime(itemID string, closesAt time.Time) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()

	resp, err := s.PersistenceClient.UpdateAuctionCloseTime(
		ctx,
		&pb.UpdateAuctionCloseTimeRequest{
			AuctionId: itemID,
			ClosesAt:  timestamppb.New(closesAt),
		},
	)

	if err != nil {
		log.Printf("failed to update close time for %s: %v", itemID, err)
		return
	}

	if !resp.Success {
		log.Printf("persistence rejected close time update for %s: %s", itemID, resp.Error)
	}
}

func (s *Server) RecoverBooks(ctx context.Context) error {
	auctionsResp, err := s.PersistenceClient.ListActiveAuctions(
		ctx,
		&pb.ListActiveAuctionsRequest{},
	)
	if err != nil {
		return err
	}

	auctionIDs := make([]string, 0, len(auctionsResp.Auctions))

	for _, auction := range auctionsResp.Auctions {
		auctionIDs = append(auctionIDs, auction.Id)
	}

	eventsResp, err := s.PersistenceClient.ListEvents(
		ctx,
		&pb.ListEventsRequest{
			AuctionIds: auctionIDs,
			EventTypes: []string{
				"BID_PLACED",
				"BID_CANCELLED",
			},
		},
	)
	if err != nil {
		return err
	}

	// Events are expected to be ordered by created_at ASC.
	// The latest event for each bid determines its recovery state.
	latestByBid := make(map[string]*pb.Event)

	for _, event := range eventsResp.Events {
		latestByBid[event.BidId] = event
	}

	eventsByAuction := make(map[string][]service.BidPlacedEvent)

	for _, event := range latestByBid {
		if event.EventType != "BID_PLACED" {
			continue
		}

		var payload struct {
			BidderID    string    `json:"bidder_id"`
			Price       int64     `json:"price"`
			SubmittedAt time.Time `json:"submitted_at"`
			SequenceNo  int64     `json:"sequence_no"`
		}

		if err := json.Unmarshal(event.Payload, &payload); err != nil {
			return err
		}

		eventsByAuction[event.AuctionId] = append(
			eventsByAuction[event.AuctionId],
			service.BidPlacedEvent{
				BidID:       event.BidId,
				BidderID:    payload.BidderID,
				ItemID:      event.AuctionId,
				Price:       payload.Price,
				SubmittedAt: payload.SubmittedAt,
				SequenceNo:  payload.SequenceNo,
			},
		)
	}

	for _, auction := range auctionsResp.Auctions {
		events := eventsByAuction[auction.Id]

		book := service.ReplayBidBook(
			auction.Id,
			auction.ClosesAt.AsTime(),
			events,
		)

		s.BooksMu.Lock()
		s.Books[auction.Id] = book
		s.BooksMu.Unlock()
	}

	return nil
}

func (s *Server) OpenAuction(
	ctx context.Context,
	req *pb.OpenAuctionRequest,
) (*pb.OpenAuctionResponse, error) {
	s.BooksMu.Lock()
	defer s.BooksMu.Unlock()

	book, exists := s.Books[req.ItemId]
	if exists {
		book.SafeOpen(req.ClosesAt.AsTime())
		return &pb.OpenAuctionResponse{Opened: true}, nil
	}

	book = service.NewBidBook(req.ItemId, req.ClosesAt.AsTime())
	book.SafeOpen(req.ClosesAt.AsTime())
	s.Books[req.ItemId] = book

	return &pb.OpenAuctionResponse{Opened: true}, nil
}

func (s *Server) ListActiveBids(
	ctx context.Context,
	req *pb.ListActiveBidsRequest,
) (*pb.ListActiveBidsResponse, error) {
	s.BooksMu.RLock()
	book, exists := s.Books[req.ItemId]
	s.BooksMu.RUnlock()

	if !exists {
		return &pb.ListActiveBidsResponse{}, nil
	}

	bids := book.AllBids()

	resp := &pb.ListActiveBidsResponse{
		Bids: make([]*pb.Bid, 0),
	}

	for _, bid := range bids {
		if bid.Status != service.BidStatusActive {
			continue
		}

		resp.Bids = append(resp.Bids, bidToProto(bid))
	}

	return resp, nil
}
