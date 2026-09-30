package handler

import (
	"context"
	"errors"
	"log"
	"time"

	"github.com/jackc/pgx/v5"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
	"google.golang.org/protobuf/types/known/timestamppb"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"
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

func (s *Server) SaveBid(
	ctx context.Context,
	req *gen.SaveBidRequest,
) (*gen.SaveBidResponse, error) {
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
		return &gen.SaveBidResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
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
		return &gen.SaveBidResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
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

func stringToProtoStatus(s string) gen.BidStatus {
	switch s {
	case "active":
		return gen.BidStatus_BID_STATUS_ACTIVE
	case "matched":
		return gen.BidStatus_BID_STATUS_MATCHED
	case "released":
		return gen.BidStatus_BID_STATUS_RELEASED
	case "cancelled":
		return gen.BidStatus_BID_STATUS_CANCELLED
	default:
		return gen.BidStatus_BID_STATUS_UNSPECIFIED
	}
}

func (s *Server) UpdateBidStatus(
	ctx context.Context,
	req *gen.UpdateBidStatusRequest,
) (*gen.UpdateBidStatusResponse, error) {
	createdAt, err := time.Parse(time.RFC3339Nano, req.Event.CreatedAt)
	if err != nil {
		return &gen.UpdateBidStatusResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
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

	if err := s.bidService.CancelBidWithEvent(
		ctx,
		req.BidId,
		status,
		event,
	); err != nil {
		return &gen.UpdateBidStatusResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.UpdateBidStatusResponse{Success: true}, nil
}

func (s *Server) GetBid(
	ctx context.Context,
	req *gen.GetBidRequest,
) (*gen.GetBidResponse, error) {
	bid, err := s.bidService.GetBid(
		ctx,
		req.BidId,
	)
	if err != nil {
		return nil, err
	}

	return &gen.GetBidResponse{
		Bid: &gen.Bid{
			BidId:       bid.ID,
			ItemId:      bid.ItemID,
			BidderId:    bid.BidderID,
			Price:       bid.Price,
			Status:      stringToProtoStatus(bid.Status),
			SequenceNo:  bid.SequenceNo,
			SubmittedAt: timestamppb.New(bid.SubmittedAt),
		},
	}, nil
}
func (s *Server) ListBidsByItemID(
	ctx context.Context,
	req *gen.ListBidsByItemIDRequest,
) (*gen.ListBidsByItemIDResponse, error) {
	bids, err := s.bidService.ListBidsByItemID(
		ctx,
		req.ItemId,
	)
	if err != nil {
		return nil, err
	}

	pbBids := make([]*gen.Bid, 0, len(bids))

	for _, bid := range bids {
		pbBids = append(pbBids, &gen.Bid{
			BidId:       bid.ID,
			ItemId:      bid.ItemID,
			BidderId:    bid.BidderID,
			Price:       bid.Price,
			Status:      stringToProtoStatus(bid.Status),
			SequenceNo:  bid.SequenceNo,
			SubmittedAt: timestamppb.New(bid.SubmittedAt),
		})
	}

	return &gen.ListBidsByItemIDResponse{
		Bids: pbBids,
	}, nil
}
func (s *Server) CreateAuction(
	ctx context.Context,
	req *gen.CreateAuctionRequest,
) (*gen.CreateAuctionResponse, error) {
	log.Printf("received closes_at: %v", req.ClosesAt)

	auction, err := s.auctionService.CreateAuction(
		ctx,
		req.SellerId,
		req.Title,
		req.Description,
		req.ImageUrl,
		req.StartingPrice,
		req.StartAt.AsTime(),
		req.ClosesAt.AsTime(),
	)
	if err != nil {
		return nil, err
	}

	return &gen.CreateAuctionResponse{
		Auction: &gen.Auction{
			Id:            auction.ID,
			SellerId:      auction.SellerID,
			Title:         auction.Title,
			Description:   auction.Description,
			ImageUrl:      auction.ImageURL,
			StartingPrice: auction.StartingPrice,
			StartAt:       timestamppb.New(auction.StartAt),
			ClosesAt:      timestamppb.New(auction.ClosesAt),
			Status:        string(auction.Status),
			CreatedAt:     timestamppb.New(auction.CreatedAt),
		},
	}, nil
}

func (s *Server) ListActiveAuctions(
	ctx context.Context,
	req *gen.ListActiveAuctionsRequest,
) (*gen.ListActiveAuctionsResponse, error) {
	auctions, err := s.auctionService.ListActiveAuctions(ctx)
	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))

	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:            a.ID,
			SellerId:      a.SellerID,
			Title:         a.Title,
			Description:   a.Description,
			ImageUrl:      a.ImageURL,
			StartingPrice: a.StartingPrice,
			StartAt:       timestamppb.New(a.StartAt),
			ClosesAt:      timestamppb.New(a.ClosesAt),
			Status:        string(a.Status),
			CreatedAt:     timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListActiveAuctionsResponse{
		Auctions: pbAuctions,
	}, nil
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

func (s *Server) ListScheduledDueAuctions(
	ctx context.Context,
	req *gen.ListScheduledDueAuctionsRequest,
) (*gen.ListActiveAuctionsResponse, error) {
	auctions, err := s.auctionService.ListScheduledDue(
		ctx,
		req.Now.AsTime(),
	)

	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))

	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:            a.ID,
			SellerId:      a.SellerID,
			Title:         a.Title,
			Description:   a.Description,
			ImageUrl:      a.ImageURL,
			StartingPrice: a.StartingPrice,
			StartAt:       timestamppb.New(a.StartAt),
			ClosesAt:      timestamppb.New(a.ClosesAt),
			Status:        string(a.Status),
			CreatedAt:     timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListActiveAuctionsResponse{
		Auctions: pbAuctions,
	}, nil
}

func (s *Server) UpdateAuctionStatus(
	ctx context.Context,
	req *gen.UpdateAuctionStatusRequest,
) (*gen.UpdateAuctionStatusResponse, error) {
	err := s.auctionService.UpdateAuctionStatus(
		ctx,
		req.AuctionId,
		model.AuctionStatus(req.Status),
	)

	if err != nil {
		return &gen.UpdateAuctionStatusResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.UpdateAuctionStatusResponse{
		Success: true,
	}, nil
}

func (s *Server) GetAuction(
	ctx context.Context,
	req *gen.GetAuctionRequest,
) (*gen.GetAuctionResponse, error) {
	auction, err := s.auctionService.GetAuction(
		ctx,
		req.AuctionId,
	)

	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, status.Error(codes.NotFound, "auction not found")
		}

		return nil, status.Error(codes.Internal, "failed to get auction")
	}

	return &gen.GetAuctionResponse{
		Auction: &gen.Auction{
			Id:            auction.ID,
			SellerId:      auction.SellerID,
			Title:         auction.Title,
			Description:   auction.Description,
			ImageUrl:      auction.ImageURL,
			StartingPrice: auction.StartingPrice,
			StartAt:       timestamppb.New(auction.StartAt),
			ClosesAt:      timestamppb.New(auction.ClosesAt),
			Status:        string(auction.Status),
			CreatedAt:     timestamppb.New(auction.CreatedAt),
		},
	}, nil
}

func (s *Server) ListUpcomingAuctions(
	ctx context.Context,
	req *gen.ListUpcomingAuctionsRequest,
) (*gen.ListUpcomingAuctionsResponse, error) {
	auctions, err := s.auctionService.ListUpcomingAuctions(
		ctx,
		req.Now.AsTime(),
	)

	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))

	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:            a.ID,
			SellerId:      a.SellerID,
			Title:         a.Title,
			Description:   a.Description,
			ImageUrl:      a.ImageURL,
			StartingPrice: a.StartingPrice,
			StartAt:       timestamppb.New(a.StartAt),
			ClosesAt:      timestamppb.New(a.ClosesAt),
			Status:        string(a.Status),
			CreatedAt:     timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListUpcomingAuctionsResponse{
		Auctions: pbAuctions,
	}, nil
}

func (s *Server) ListAllAuctions(
	ctx context.Context,
	req *gen.ListAllAuctionsRequest,
) (*gen.ListAllAuctionsResponse, error) {
	auctions, err := s.auctionService.ListAllAuctions(ctx)
	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))

	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:            a.ID,
			SellerId:      a.SellerID,
			Title:         a.Title,
			Description:   a.Description,
			ImageUrl:      a.ImageURL,
			StartingPrice: a.StartingPrice,
			StartAt:       timestamppb.New(a.StartAt),
			ClosesAt:      timestamppb.New(a.ClosesAt),
			Status:        string(a.Status),
			CreatedAt:     timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListAllAuctionsResponse{
		Auctions: pbAuctions,
	}, nil
}

func (s *Server) CancelAuction(
	ctx context.Context,
	req *gen.CancelAuctionRequest,
) (*gen.CancelAuctionResponse, error) {
	err := s.auctionService.CancelAuction(
		ctx,
		req.AuctionId,
	)

	if err != nil {
		return &gen.CancelAuctionResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.CancelAuctionResponse{
		Success: true,
	}, nil
}

func (s *Server) ListClosedAuctions(
	ctx context.Context,
	req *gen.ListClosedAuctionsRequest,
) (*gen.ListClosedAuctionsResponse, error) {
	auctions, err := s.auctionService.ListClosedAuctions(ctx)
	if err != nil {
		return nil, err
	}

	pbAuctions := make([]*gen.Auction, 0, len(auctions))

	for _, a := range auctions {
		pbAuctions = append(pbAuctions, &gen.Auction{
			Id:            a.ID,
			SellerId:      a.SellerID,
			Title:         a.Title,
			Description:   a.Description,
			ImageUrl:      a.ImageURL,
			StartingPrice: a.StartingPrice,
			StartAt:       timestamppb.New(a.StartAt),
			ClosesAt:      timestamppb.New(a.ClosesAt),
			Status:        string(a.Status),
			CreatedAt:     timestamppb.New(a.CreatedAt),
		})
	}

	return &gen.ListClosedAuctionsResponse{
		Auctions: pbAuctions,
	}, nil
}