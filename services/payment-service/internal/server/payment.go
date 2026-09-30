package server

import (
	"context"
	"fmt"

	gen "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/provider"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/service"
	"google.golang.org/protobuf/types/known/timestamppb"
)

type PaymentServer struct {
	gen.UnimplementedPaymentServiceServer

	service  *service.PaymentService
	razorpay *provider.RazorpayProvider
}

func NewPaymentServer(paymentService *service.PaymentService, razorpayProvider *provider.RazorpayProvider) *PaymentServer {
	return &PaymentServer{
		service:  paymentService,
		razorpay: razorpayProvider,
	}
}

func (s *PaymentServer) CreatePayment(ctx context.Context, req *gen.CreatePaymentRequest) (*gen.CreatePaymentResponse, error) {
	if req.GetUserId() == "" {
		return &gen.CreatePaymentResponse{
			Success: false,
			Error:   "user id is required",
		}, nil
	}

	if req.GetAmount() <= 0 {
		return &gen.CreatePaymentResponse{
			Success: false,
			Error:   "payment amount must be positive",
		}, nil
	}

	currency := req.GetCurrency()

	if currency == "" {
		currency = "INR"
	}

	receipt := fmt.Sprintf("payment_%s", req.GetUserId())

	razorpayOrder, err := s.razorpay.CreateOrder(
		provider.CreateOrderRequest{
			Amount:   req.GetAmount(),
			Currency: currency,
			Receipt:  receipt,
		},
	)
	if err != nil {
		return &gen.CreatePaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	payment, err := s.service.CreatePayment(
		ctx,
		req.GetUserId(),
		razorpayOrder.OrderID,
		req.GetAmount(),
		razorpayOrder.Currency,
	)
	if err != nil {
		return &gen.CreatePaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.CreatePaymentResponse{
		Success: true,
		Payment: toProtoPayment(payment),
	}, nil
}

func (s *PaymentServer) GetPayment(ctx context.Context, req *gen.GetPaymentRequest) (*gen.GetPaymentResponse, error) {
	if req.GetPaymentId() == "" {
		return &gen.GetPaymentResponse{
			Success: false,
			Error:   "payment id is required",
		}, nil
	}

	if req.GetUserId() == "" {
		return &gen.GetPaymentResponse{
			Success: false,
			Error:   "user id is required",
		}, nil
	}

	payment, err := s.service.GetPayment(
		ctx,
		req.GetPaymentId(),
		req.GetUserId(),
	)
	if err != nil {
		return &gen.GetPaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.GetPaymentResponse{
		Success: true,
		Payment: toProtoPayment(payment),
	}, nil
}

func (s *PaymentServer) VerifyPayment(ctx context.Context, req *gen.VerifyPaymentRequest) (*gen.VerifyPaymentResponse, error) {
	if req.GetPaymentId() == "" {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "payment id is required",
		}, nil
	}

	if req.GetUserId() == "" {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "user id is required",
		}, nil
	}

	if req.GetRazorpayPaymentId() == "" {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "razorpay payment id is required",
		}, nil
	}

	if req.GetRazorpayOrderId() == "" {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "razorpay order id is required",
		}, nil
	}

	if req.GetRazorpaySignature() == "" {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "razorpay signature is required",
		}, nil
	}

	payment, err := s.service.GetPayment(
		ctx,
		req.GetPaymentId(),
		req.GetUserId(),
	)
	if err != nil {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	if payment.RazorpayOrderID != req.GetRazorpayOrderId() {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   "razorpay order id does not match payment",
		}, nil
	}

	if err := s.razorpay.VerifyPaymentSignature(
		req.GetRazorpayOrderId(),
		req.GetRazorpayPaymentId(),
		req.GetRazorpaySignature(),
	); err != nil {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	if err := s.service.CapturePayment(
		ctx,
		payment.PaymentID,
		req.GetRazorpayPaymentId(),
	); err != nil {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	payment, err = s.service.GetPayment(
		ctx,
		payment.PaymentID,
		req.GetUserId(),
	)
	if err != nil {
		return &gen.VerifyPaymentResponse{
			Success: false,
			Error:   err.Error(),
		}, nil
	}

	return &gen.VerifyPaymentResponse{
		Success: true,
		Payment: toProtoPayment(payment),
	}, nil
}

func toProtoPayment(payment *model.Payment) *gen.Payment {
	if payment == nil {
		return nil
	}

	return &gen.Payment{
		PaymentId:         payment.PaymentID,
		UserId:            payment.UserID,
		RazorpayOrderId:   payment.RazorpayOrderID,
		RazorpayPaymentId: payment.RazorpayPaymentID,
		Amount:            payment.Amount,
		Currency:          payment.Currency,
		Status:            string(payment.Status),
		CreatedAt:         timestamppb.New(payment.CreatedAt),
		UpdatedAt:         timestamppb.New(payment.UpdatedAt),
	}
}