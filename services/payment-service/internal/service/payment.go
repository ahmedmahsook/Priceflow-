package service

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	gen "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/repository"
)

type PaymentService struct {
	repo        *repository.PaymentRepository
	walletClient gen.WalletServiceClient
}

func NewPaymentService(repo *repository.PaymentRepository, walletClient gen.WalletServiceClient) *PaymentService {
	return &PaymentService{
		repo:         repo,
		walletClient: walletClient,
	}
}

func (s *PaymentService) CreatePayment(ctx context.Context, userID string, razorpayOrderID string, amount int64, currency string) (*model.Payment, error) {
	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	if razorpayOrderID == "" {
		return nil, fmt.Errorf("razorpay order id is required")
	}

	if amount <= 0 {
		return nil, fmt.Errorf("payment amount must be positive")
	}

	if currency == "" {
		currency = "INR"
	}

	existingPayment, err := s.repo.GetByRazorpayOrderID(ctx, razorpayOrderID)
	if err == nil {
		if existingPayment.UserID != userID {
			return nil, fmt.Errorf("razorpay order already belongs to another user")
		}

		if existingPayment.Amount != amount {
			return nil, fmt.Errorf("payment amount does not match existing payment")
		}

		return existingPayment, nil
	}

	if err != pgx.ErrNoRows {
		return nil, err
	}

	now := time.Now()

	payment := &model.Payment{
		PaymentID:       uuid.NewString(),
		UserID:          userID,
		RazorpayOrderID: razorpayOrderID,
		Amount:          amount,
		Currency:        currency,
		Status:          model.PaymentStatusCreated,
		CreatedAt:       now,
		UpdatedAt:       now,
	}

	if err := s.repo.Create(ctx, payment); err != nil {
		return nil, err
	}

	return payment, nil
}

func (s *PaymentService) GetPayment(ctx context.Context, paymentID string, userID string) (*model.Payment, error) {
	if paymentID == "" {
		return nil, fmt.Errorf("payment id is required")
	}

	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	payment, err := s.repo.GetByID(ctx, paymentID)
	if err != nil {
		return nil, err
	}

	if payment.UserID != userID {
		return nil, fmt.Errorf("payment does not belong to user")
	}

	return payment, nil
}

func (s *PaymentService) GetPaymentByRazorpayOrderID(ctx context.Context, razorpayOrderID string) (*model.Payment, error) {
	if razorpayOrderID == "" {
		return nil, fmt.Errorf("razorpay order id is required")
	}

	return s.repo.GetByRazorpayOrderID(ctx, razorpayOrderID)
}

func (s *PaymentService) MarkFailed(ctx context.Context, paymentID string) error {
	if paymentID == "" {
		return fmt.Errorf("payment id is required")
	}

	payment, err := s.repo.GetByID(ctx, paymentID)
	if err != nil {
		return err
	}

	if payment.Status == model.PaymentStatusCaptured {
		return fmt.Errorf("captured payment cannot be marked as failed")
	}

	if payment.Status == model.PaymentStatusRefunded {
		return fmt.Errorf("refunded payment cannot be marked as failed")
	}

	if payment.Status == model.PaymentStatusFailed {
		return nil
	}

	return s.repo.UpdateStatus(
		ctx,
		paymentID,
		model.PaymentStatusFailed,
	)
}

func (s *PaymentService) CapturePayment(ctx context.Context, paymentID string, razorpayPaymentID string) error {
	if paymentID == "" {
		return fmt.Errorf("payment id is required")
	}

	if razorpayPaymentID == "" {
		return fmt.Errorf("razorpay payment id is required")
	}

	payment, err := s.repo.GetByID(ctx, paymentID)
	if err != nil {
		return err
	}

	if payment.Status == model.PaymentStatusCaptured {
		if payment.RazorpayPaymentID != razorpayPaymentID {
			return fmt.Errorf("payment already captured with a different razorpay payment id")
		}

		return nil
	}

	if payment.Status == model.PaymentStatusRefunded {
		return fmt.Errorf("refunded payment cannot be captured")
	}

	if payment.Status == model.PaymentStatusFailed {
		return fmt.Errorf("failed payment cannot be captured")
	}

	existingPayment, err := s.repo.GetByRazorpayPaymentID(ctx, razorpayPaymentID)
	if err == nil {
		if existingPayment.PaymentID != paymentID {
			return fmt.Errorf("razorpay payment already belongs to another payment")
		}

		return nil
	}

	if err != pgx.ErrNoRows {
		return err
	}

	if err := s.repo.SetRazorpayPaymentID(
		ctx,
		paymentID,
		razorpayPaymentID,
	); err != nil {
		return err
	}

	_, err = s.walletClient.Deposit(
		ctx,
		&gen.DepositRequest{
			UserId:      payment.UserID,
			Amount:      payment.Amount,
			ReferenceId: fmt.Sprintf("payment:%s", payment.PaymentID),
		},
	)
	if err != nil {
		return fmt.Errorf("wallet deposit failed: %w", err)
	}

	if err := s.repo.UpdateStatus(
		ctx,
		paymentID,
		model.PaymentStatusCaptured,
	); err != nil {
		return err
	}

	return nil
}