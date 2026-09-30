package server

import (
	"context"

	"google.golang.org/protobuf/types/known/timestamppb"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"

	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/service"
	"google.golang.org/protobuf/types/known/emptypb"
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
	result := &pb.Escrow{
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

	if e.ProtectionStartedAt != nil {
		result.ProtectionStartedAt = timestamppb.New(*e.ProtectionStartedAt)
	}

	return result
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
func (s *EscrowServer) MarkShipped(ctx context.Context, req *pb.MarkShippedRequest) (*pb.MarkShippedResponse, error) {
	if req.EscrowId == "" {
		return &pb.MarkShippedResponse{
			Success: false,
			Error:   "escrow id is required",
		}, nil
	}

	if err := s.service.MarkShipped(ctx, req.EscrowId); err != nil {
		return &pb.MarkShippedResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.MarkShippedResponse{
		Success: true,
	}, nil
}
func (s *EscrowServer) SettleEscrow(ctx context.Context, req *pb.SettleEscrowRequest) (*pb.SettleEscrowResponse, error) {
	if req.EscrowId == "" {
		return &pb.SettleEscrowResponse{
			Success: false,
			Error:   "escrow id is required",
		}, nil
	}

	if err := s.service.SettleEscrow(ctx, req.EscrowId); err != nil {
		return &pb.SettleEscrowResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.SettleEscrowResponse{
		Success: true,
	}, nil
}
func (s *EscrowServer) StartProtection(ctx context.Context, req *pb.StartProtectionRequest) (*pb.StartProtectionResponse, error) {
	err := s.service.StartProtection(ctx, req.GetEscrowId())
	if err != nil {
		return &pb.StartProtectionResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &pb.StartProtectionResponse{
		Success: true,
	}, nil
}
func (s *EscrowServer) ClaimSettlement(ctx context.Context, req *pb.ClaimSettlementRequest) (*pb.ClaimSettlementResponse, error) {
    err := s.service.ClaimSettlement(ctx, req.GetEscrowId())
    if err != nil {
        return &pb.ClaimSettlementResponse{
            Success: false,
            Error:   err.Error(),
        }, nil
    }

    return &pb.ClaimSettlementResponse{
        Success: true,
    }, nil
}
func (s *EscrowServer) ListEscrows(ctx context.Context, req *pb.ListEscrowsRequest) (*pb.ListEscrowsResponse, error) {
	escrows, err := s.service.ListEscrows(ctx)
	if err != nil {
		return &pb.ListEscrowsResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	response := &pb.ListEscrowsResponse{
		Success: true,
		Escrows: make([]*pb.Escrow, 0, len(escrows)),
	}

	for _, escrow := range escrows {
		response.Escrows = append(response.Escrows, toProtoEscrow(escrow))
	}

	return response, nil
}
func (s *EscrowServer) GetSettledAmount(ctx context.Context, req *emptypb.Empty) (*pb.GetSettledAmountResponse, error) {
	total, err := s.service.GetSettledAmount(ctx)
	if err != nil {
		return nil, err
	}

	return &pb.GetSettledAmountResponse{
		Total: total,
	}, nil
}