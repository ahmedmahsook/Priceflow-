package handler

import (
	"context"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type DisputeHandler struct {
	gen.UnimplementedDisputeServiceServer
	service *service.DisputeService
}

func NewDisputeHandler(service *service.DisputeService) *DisputeHandler {
	return &DisputeHandler{
		service: service,
	}
}

func (h *DisputeHandler) CreateDispute(ctx context.Context, req *gen.CreateDisputeRequest) (*gen.CreateDisputeResponse, error) {
	dispute, err := h.service.CreateDispute(
		ctx,
		req.GetOrderId(),
		req.GetBuyerId(),
		req.GetReason(),
		req.GetDescription(),
	)
	if err != nil {
		return &gen.CreateDisputeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.CreateDisputeResponse{
		Success: true,
		Dispute: toProtoDispute(dispute),
	}, nil
}

func (h *DisputeHandler) GetDispute(ctx context.Context, req *gen.GetDisputeRequest) (*gen.GetDisputeResponse, error) {
	dispute, err := h.service.GetDispute(ctx, req.GetDisputeId())
	if err != nil {
		return &gen.GetDisputeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.GetDisputeResponse{
		Success: true,
		Dispute: toProtoDispute(dispute),
	}, nil
}

func (h *DisputeHandler) GetDisputeByOrderID(ctx context.Context, req *gen.GetDisputeByOrderIDRequest) (*gen.GetDisputeResponse, error) {
	dispute, err := h.service.GetDisputeByOrderID(ctx, req.GetOrderId())
	if err != nil {
		return &gen.GetDisputeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.GetDisputeResponse{
		Success: true,
		Dispute: toProtoDispute(dispute),
	}, nil
}

func (h *DisputeHandler) UpdateDisputeStatus(ctx context.Context, req *gen.UpdateDisputeStatusRequest) (*gen.UpdateDisputeStatusResponse, error) {
	dispute, err := h.service.UpdateDisputeStatus(
		ctx,
		req.GetDisputeId(),
		model.DisputeStatus(req.GetStatus()),
	)
	if err != nil {
		return &gen.UpdateDisputeStatusResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.UpdateDisputeStatusResponse{
		Success: true,
		Dispute: toProtoDispute(dispute),
	}, nil
}

func (h *DisputeHandler) ResolveDispute(ctx context.Context, req *gen.ResolveDisputeRequest) (*gen.ResolveDisputeResponse, error) {
	dispute, err := h.service.ResolveDispute(
		ctx,
		req.GetDisputeId(),
		model.DisputeStatus(req.GetStatus()),
		req.GetResolution(),
		req.GetResolvedBy(),
	)
	if err != nil {
		return &gen.ResolveDisputeResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.ResolveDisputeResponse{
		Success: true,
		Dispute: toProtoDispute(dispute),
	}, nil
}

func toProtoDispute(dispute *model.Dispute) *gen.Dispute {
	result := &gen.Dispute{
		DisputeId:   dispute.DisputeID,
		OrderId:     dispute.OrderID,
		AuctionId:   dispute.AuctionID,
		BuyerId:     dispute.BuyerID,
		SellerId:    dispute.SellerID,
		Reason:      dispute.Reason,
		Description: dispute.Description,
		Status:      string(dispute.Status),
		ResolvedAt:  nil,
		CreatedAt:   timestamppb.New(dispute.CreatedAt),
		UpdatedAt:   timestamppb.New(dispute.UpdatedAt),
	}

	if dispute.Resolution != nil {
		result.Resolution = *dispute.Resolution
	}

	if dispute.ResolvedBy != nil {
		result.ResolvedBy = *dispute.ResolvedBy
	}

	if dispute.ResolvedAt != nil {
		result.ResolvedAt = timestamppb.New(*dispute.ResolvedAt)
	}

	return result
}
func (h *DisputeHandler) ListDisputes(ctx context.Context, req *gen.ListDisputesRequest) (*gen.ListDisputesResponse, error) {
	disputes, err := h.service.ListDisputes(ctx)
	if err != nil {
		return &gen.ListDisputesResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	response := &gen.ListDisputesResponse{
		Success:  true,
		Disputes: make([]*gen.Dispute, 0, len(disputes)),
	}

	for _, dispute := range disputes {
		response.Disputes = append(response.Disputes, toProtoDispute(dispute))
	}

	return response, nil
}