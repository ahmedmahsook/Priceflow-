package server

import (
	"container/heap"
	"context"
	"log"
	"time"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/bid-book-engine/internal/service"

	"github.com/google/uuid"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type Server struct {
	pb.UnimplementedBidBookEngineServer
	Book              *service.BidBook
	PersistenceClient pb.PersistenceServiceClient
}

func bidToProto(b *service.Bid) *pb.Bid {
	return &pb.Bid{
		BidId:    b.BidID,
		BidderId: b.BidderID,
		ItemId:   b.ItemID,
		Price:    b.Price,
	}
}

func (s *Server) PlaceBid(ctx context.Context, req *pb.PlaceBidRequest) (*pb.PlaceBidResponse, error) {
	if req.Bid.Price <= 0 {
		return &pb.PlaceBidResponse{Accepted: false}, nil
	}

	if _, exists := s.Book.Find(req.Bid.BidId); exists {
		return &pb.PlaceBidResponse{Accepted: false}, nil
	}

	currentTop := s.Book.Top()
	if currentTop != nil && req.Bid.Price <= currentTop.Price {
		return &pb.PlaceBidResponse{
			Accepted:            false,
			CurrentHighestPrice: currentTop.Price,
		}, nil
	}

	bid := &service.Bid{
		BidID:       req.Bid.BidId,
		BidderID:    req.Bid.BidderId,
		ItemID:      req.Bid.ItemId,
		Price:       req.Bid.Price,
		SubmittedAt: time.Now(),
		Status:      service.BidStatusActive,
	}

	heap.Push(s.Book, bid)

   s.Book.MaybeExtendClose(bid.SubmittedAt)

	top := s.Book.Top()
	isTop := top != nil && top.BidID == bid.BidID

	go s.persistBid(bid)

	return &pb.PlaceBidResponse{
		Accepted:            true,
		YourBid:             bidToProto(bid),
		IsTopBid:             isTop,
		CurrentHighestPrice:  top.Price,
	}, nil
}
func (s *Server) persistBid(bid *service.Bid) {
	protoBid := &pb.Bid{
		BidId:       bid.BidID,
		BidderId:    bid.BidderID,
		ItemId:      bid.ItemID,
		Price:       bid.Price,
		Status:      pb.BidStatus_BID_STATUS_ACTIVE,
		SequenceNo:  bid.SequenceNo,
		SubmittedAt: timestamppb.New(bid.SubmittedAt),
	}

	event := &pb.Event{
		EventId:   uuid.NewString(),
		EventType: "BID_PLACED",
		BidId:     bid.BidID,
		Payload:   []byte(`{}`),
		CreatedAt: time.Now().Format(time.RFC3339),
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

func (s *Server) CancelBid(ctx context.Context, req *pb.CancelBidRequest) (*pb.CancelBidResponse, error) {
	bid, ok := s.Book.Find(req.BidId)
	if !ok {
		return &pb.CancelBidResponse{Cancelled: false}, nil
	}

	if bid.BidderID != req.BidderId {
		return &pb.CancelBidResponse{Cancelled: false}, nil
	}

	s.Book.Remove(bid)

	go s.persistCancel(bid)

	return &pb.CancelBidResponse{Cancelled: true}, nil
}

func (s *Server) persistCancel(bid *service.Bid) {
	event := &pb.Event{
		EventId:   uuid.NewString(),
		EventType: "BID_CANCELLED",
		BidId:     bid.BidID,
		Payload:   []byte(`{}`),
		CreatedAt: time.Now().Format(time.RFC3339),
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