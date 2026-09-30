package handler

import (
	"context"

	"github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/service"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type OrderHandler struct {
	gen.UnimplementedOrderServiceServer
	service *service.OrderService
}

func NewOrderHandler(service *service.OrderService) *OrderHandler {
	return &OrderHandler{
		service: service,
	}
}

func (h *OrderHandler) CreateOrder(ctx context.Context, req *gen.CreateOrderRequest) (*gen.CreateOrderResponse, error) {
	order, err := h.service.CreateOrder(
		ctx,
		req.GetAuctionId(),
		req.GetMatchId(),
		req.GetBuyerId(),
		req.GetSellerId(),
		req.GetAmount(),
	)
	if err != nil {
		return &gen.CreateOrderResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.CreateOrderResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func (h *OrderHandler) GetOrder(ctx context.Context, req *gen.GetOrderRequest) (*gen.GetOrderResponse, error) {
	order, err := h.service.GetOrder(ctx, req.GetOrderId(), req.GetUserId())
	if err != nil {
		return &gen.GetOrderResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.GetOrderResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func (h *OrderHandler) GetOrderByAuctionID(ctx context.Context, req *gen.GetOrderByAuctionIDRequest) (*gen.GetOrderResponse, error) {
	order, err := h.service.GetOrderByAuctionID(ctx, req.GetAuctionId(), req.GetUserId())
	if err != nil {
		return &gen.GetOrderResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.GetOrderResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}
func (h *OrderHandler) ConfirmOrder(ctx context.Context, req *gen.ConfirmOrderRequest) (*gen.ConfirmOrderResponse, error) {
	order, err := h.service.ConfirmOrder(
		ctx,
		req.GetOrderId(),
		req.GetBuyerId(),
		req.GetShippingAddress(),
	)
	if err != nil {
		return &gen.ConfirmOrderResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.ConfirmOrderResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func (h *OrderHandler) MarkShipped(ctx context.Context, req *gen.OrderMarkShippedRequest) (*gen.OrderMarkShippedResponse, error) {
	order, err := h.service.MarkShipped(
		ctx,
		req.GetOrderId(),
		req.GetSellerId(),
		req.GetCarrier(),
		req.GetTrackingNumber(),
	)
	if err != nil {
		return &gen.OrderMarkShippedResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.OrderMarkShippedResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func (h *OrderHandler) MarkDelivered(ctx context.Context, req *gen.OrderMarkDeliveredRequest) (*gen.OrderMarkDeliveredResponse, error) {
	order, err := h.service.MarkDelivered(
		ctx,
		req.GetOrderId(),
		req.GetBuyerId(),
	)
	if err != nil {
		return &gen.OrderMarkDeliveredResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.OrderMarkDeliveredResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func (h *OrderHandler) ConfirmReceipt(ctx context.Context, req *gen.ConfirmReceiptRequest) (*gen.ConfirmReceiptResponse, error) {
	order, err := h.service.ConfirmReceipt(
		ctx,
		req.GetOrderId(),
		req.GetBuyerId(),
	)
	if err != nil {
		return &gen.ConfirmReceiptResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.ConfirmReceiptResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}

func toProtoOrder(order *model.Order) *gen.Order {
	result := &gen.Order{
		OrderId:         order.OrderID,
		AuctionId:       order.AuctionID,
		MatchId:         order.MatchID,
		BuyerId:         order.BuyerID,
		SellerId:        order.SellerID,
		Amount:          order.Amount,
		Status:          string(order.Status),
		ShippingAddress: order.ShippingAddress,
		Carrier:         order.Carrier,
		TrackingNumber:  order.TrackingNumber,
		CreatedAt:       timestamppb.New(order.CreatedAt),
		UpdatedAt:       timestamppb.New(order.UpdatedAt),
	}

	if order.ShippedAt != nil {
		result.ShippedAt = timestamppb.New(*order.ShippedAt)
	}

	if order.DeliveredAt != nil {
		result.DeliveredAt = timestamppb.New(*order.DeliveredAt)
	}

	return result
}
func (h *OrderHandler) ListOrders(ctx context.Context, req *gen.ListOrdersRequest) (*gen.ListOrdersResponse, error) {
	orders, err := h.service.ListOrders(ctx)
	if err != nil {
		return &gen.ListOrdersResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	response := &gen.ListOrdersResponse{
		Success: true,
		Orders:  make([]*gen.Order, 0, len(orders)),
	}

	for _, order := range orders {
		response.Orders = append(response.Orders, toProtoOrder(order))
	}

	return response, nil
}
func (h *OrderHandler) ListMyOrders(ctx context.Context, req *gen.ListMyOrdersRequest) (*gen.ListOrdersResponse, error) {
	orders, err := h.service.ListMyOrders(ctx, req.GetUserId())
	if err != nil {
		return &gen.ListOrdersResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	response := &gen.ListOrdersResponse{
		Success: true,
		Orders:  make([]*gen.Order, 0, len(orders)),
	}

	for _, order := range orders {
		response.Orders = append(response.Orders, toProtoOrder(order))
	}

	return response, nil
}
func (h *OrderHandler) RefundOrder(ctx context.Context, req *gen.RefundOrderRequest) (*gen.RefundOrderResponse, error) {
	order, err := h.service.RefundOrder(
		ctx,
		req.GetOrderId(),
	)
	if err != nil {
		return &gen.RefundOrderResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.RefundOrderResponse{
		Success: true,
		Order:   toProtoOrder(order),
	}, nil
}