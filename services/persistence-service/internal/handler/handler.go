package handler

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"
)

type Server struct {
	gen.UnimplementedPersistenceServiceServer
	bidService *service.BidService
}

func NewServer(bidService *service.BidService) *Server {
	return &Server{bidService: bidService}
}

func (s *Server) SaveBid(ctx context.Context, req *gen.SaveBidRequest) (*gen.SaveBidResponse, error) {
	bid := &model.Bid{
		ID:          req.Bid.BidId,
		ItemID:      req.Bid.ItemId,
		BidderID:    req.Bid.BidderId,
		Price:       req.Bid.Price,
		Status:      protoStatusToString(req.Bid.Status),
		SequenceNo:  req.Bid.SequenceNo,
		SubmittedAt: req.Bid.SubmittedAt.AsTime(),
	}

	createdAt, err := time.Parse(time.RFC3339, req.Event.CreatedAt)
	if err != nil {
		return &gen.SaveBidResponse{Success: false, Error: err.Error()}, nil
	}

	event := &model.Event{
		EventID:   req.Event.EventId,
		EventType: req.Event.EventType,
		BidID:     req.Event.BidId,
		Payload:   req.Event.Payload,
		CreatedAt: createdAt,
	}

	if err := s.bidService.PlaceBidWithEvent(ctx, bid, event); err != nil {
		return &gen.SaveBidResponse{Success: false, Error: err.Error()}, nil
	}

	return &gen.SaveBidResponse{Success: true}, nil
}

func protoStatusToString(s gen.BidStatus) string {
	switch s {
	case gen.BidStatus_BID_STATUS_ACTIVE:
		return "active"
	case gen.BidStatus_BID_STATUS_MATCHED:
		return "matched"
	case gen.BidStatus_BID_STATUS_RELEASED:
		return "released"
	case gen.BidStatus_BID_STATUS_CANCELLED:
		return "cancelled"
	default:
		return "unspecified"
	}
}
func (s *Server) UpdateBidStatus(ctx context.Context, req *gen.UpdateBidStatusRequest) (*gen.UpdateBidStatusResponse, error) {
	createdAt, err := time.Parse(time.RFC3339, req.Event.CreatedAt)
	if err != nil {
		return &gen.UpdateBidStatusResponse{Success: false, Error: err.Error()}, nil
	}

	event := &model.Event{
		EventID:   req.Event.EventId,
		EventType: req.Event.EventType,
		BidID:     req.Event.BidId,
		Payload:   req.Event.Payload,
		CreatedAt: createdAt,
	}

	status := protoStatusToString(req.Status)

	if err := s.bidService.CancelBidWithEvent(ctx, req.BidId, status, event); err != nil {
		return &gen.UpdateBidStatusResponse{Success: false, Error: err.Error()}, nil
	}

	return &gen.UpdateBidStatusResponse{Success: true}, nil
}