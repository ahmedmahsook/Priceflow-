package handler

import (
	"context"
	"log"
	"time"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type Server struct {
	gen.UnimplementedPersistenceServiceServer
	bidService     *service.BidService
	matchService   *service.MatchService
	auctionService *service.AuctionService
	eventService   *service.EventService
}

func NewServer(
	bidService *service.BidService,
	matchService *service.MatchService,
	auctionService *service.AuctionService,
	eventService *service.EventService,
) *Server {
	return &Server{
		bidService:     bidService,
		matchService:   matchService,
		auctionService: auctionService,
		eventService:   eventService,
	}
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

	createdAt, err := time.Parse(time.RFC3339Nano, req.Event.CreatedAt)
	if err != nil {
		return &gen.SaveBidResponse{Success: false, Error: err.Error()}, nil
	}

	event := &model.Event{
		EventID:   req.Event.EventId,
		EventType: req.Event.EventType,
		BidID:     req.Event.BidId,
		AuctionID: req.Event.AuctionId,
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
	createdAt, err := time.Parse(time.RFC3339Nano, req.Event.CreatedAt)
	if err != nil {
		return &gen.UpdateBidStatusResponse{Success: false, Error: err.Error()}, nil
	}

	event := &model.Event{
		EventID:   req.Event.EventId,
		EventType: req.Event.EventType,
		BidID:     req.Event.BidId,
		AuctionID: req.Event.AuctionId,
		Payload:   req.Event.Payload,
		CreatedAt: createdAt,
	}

	status := protoStatusToString(req.Status)

	if err := s.bidService.CancelBidWithEvent(ctx, req.BidId, status, event); err != nil {
		return &gen.UpdateBidStatusResponse{Success: false, Error: err.Error()}, nil
	}

	return &gen.UpdateBidStatusResponse{Success: true}, nil
}
func (s *Server) CreateAuction(ctx context.Context, req *gen.CreateAuctionRequest) (*gen.CreateAuctionResponse, error) {
	log.Printf("received closes_at: %v", req.ClosesAt)

	auction, err := s.auctionService.CreateAuction(ctx, req.ClosesAt.AsTime())
	if err != nil {
		return nil, err
	}

	return &gen.CreateAuctionResponse{
		Auction: &gen.Auction{
			Id:        auction.ID,
			ClosesAt:  timestamppb.New(auction.ClosesAt),
			Status:    string(auction.Status),
			CreatedAt: timestamppb.New(auction.CreatedAt),
		},
	}, nil
}

func (s *Server) ListActiveAuctions(ctx context.Context, req *gen.ListActiveAuctionsRequest) (*gen.ListActiveAuctionsResponse, error) {
	auctions, err := s.auctionService.ListActiveAuctions(ctx)
	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))
	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:        a.ID,
			ClosesAt:  timestamppb.New(a.ClosesAt),
			Status:    string(a.Status),
			CreatedAt: timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListActiveAuctionsResponse{Auctions: pbAuctions}, nil
}
func (s *Server) UpdateAuctionCloseTime(
	ctx context.Context,
	req *gen.UpdateAuctionCloseTimeRequest,
) (*gen.UpdateAuctionCloseTimeResponse, error) {

	err := s.auctionService.UpdateAuctionCloseTime(
		ctx,
		req.AuctionId,
		req.ClosesAt.AsTime(),
	)

	if err != nil {
		return &gen.UpdateAuctionCloseTimeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.UpdateAuctionCloseTimeResponse{
		Success: true,
	}, nil
}
func (s *Server) ListEvents(
	ctx context.Context,
	req *gen.ListEventsRequest,
) (*gen.ListEventsResponse, error) {
	events, err := s.eventService.ListEvents(
		ctx,
		req.AuctionIds,
		req.EventTypes,
	)
	if err != nil {
		return nil, err
	}

	pbEvents := make([]*gen.Event, 0, len(events))

	for _, event := range events {
		pbEvents = append(pbEvents, &gen.Event{
			EventId:   event.EventID,
			EventType: event.EventType,
			BidId:     event.BidID,
			AuctionId: event.AuctionID,
			Payload:   event.Payload,
			CreatedAt: event.CreatedAt.Format(time.RFC3339Nano),
		})
	}

	return &gen.ListEventsResponse{
		Events: pbEvents,
	}, nil
}
