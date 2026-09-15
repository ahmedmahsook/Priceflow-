package server

import (
	"context"

	"google.golang.org/protobuf/types/known/timestamppb"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"

	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/service"
)

type EscrowServer struct {
	pb.UnimplementedEscrowServiceServer
	service *service.EscrowService
}

func NewEscrowServer(service *service.EscrowService) *EscrowServer {
	return &EscrowServer{
		service: service,
	}
}

func (s *EscrowServer) CreateEscrow(ctx context.Context, req *pb.CreateEscrowRequest) (*pb.CreateEscrowResponse, error) {
	escrow, err := s.service.CreateEscrow(
		ctx,
		req.GetAuctionId(),
		req.GetMatchId(),
		req.GetBidId(),
		req.GetBuyerId(),
		req.GetSellerId(),
		req.GetAmount(),
	)
	if err != nil {
		return &pb.CreateEscrowResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.CreateEscrowResponse{
		Success: true,
		Escrow:  toProtoEscrow(escrow),
	}, nil
}

func (s *EscrowServer) GetEscrowByAuctionID(ctx context.Context, req *pb.GetEscrowByAuctionIDRequest) (*pb.GetEscrowResponse, error) {
	escrow, err := s.service.GetEscrowByAuctionID(ctx, req.GetAuctionId())
	if err != nil {
		return &pb.GetEscrowResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.GetEscrowResponse{
		Success: true,
		Escrow:  toProtoEscrow(escrow),
	}, nil
}

func (s *EscrowServer) TransitionStatus(ctx context.Context, req *pb.TransitionStatusRequest) (*pb.TransitionStatusResponse, error) {
	err := s.service.TransitionStatus(
		ctx,
		req.GetEscrowId(),
		req.GetNewStatus(),
	)
	if err != nil {
		return &pb.TransitionStatusResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.TransitionStatusResponse{
		Success: true,
	}, nil
}

func toProtoEscrow(e *model.Escrow) *pb.Escrow {
	return &pb.Escrow{
		EscrowId:  e.EscrowID,
		AuctionId: e.AuctionID,
		MatchId:   e.MatchID,
		BidId:     e.BidID,
		BuyerId:   e.BuyerID,
		SellerId:  e.SellerID,
		Amount:    e.Amount,
		Status:    e.Status,
		CreatedAt: timestamppb.New(e.CreatedAt),
		UpdatedAt: timestamppb.New(e.UpdatedAt),
	}
}
func (s *EscrowServer) RefundEscrow(ctx context.Context, req *pb.RefundEscrowRequest) (*pb.RefundEscrowResponse, error) {
	err := s.service.RefundEscrow(ctx, req.GetEscrowId())
	if err != nil {
		return &pb.RefundEscrowResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.RefundEscrowResponse{
		Success: true,
	}, nil
}