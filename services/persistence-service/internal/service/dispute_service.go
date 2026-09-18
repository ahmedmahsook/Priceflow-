package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
)

type DisputeEscrowClient interface {
	GetEscrowIDByAuctionID(context.Context, string) (string, error)
	TransitionStatus(context.Context, string, string) error
}

type DisputeService struct {
	repo         *repository.DisputeRepository
	orderRepo    *repository.OrderRepository
	escrowClient DisputeEscrowClient
}

func NewDisputeService(repo *repository.DisputeRepository, orderRepo *repository.OrderRepository, escrowClient DisputeEscrowClient) *DisputeService {
	return &DisputeService{
		repo:         repo,
		orderRepo:    orderRepo,
		escrowClient: escrowClient,
	}
}

func (s *DisputeService) CreateDispute(ctx context.Context, orderID string, buyerID string, reason string, description string) (*model.Dispute, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if buyerID == "" {
		return nil, fmt.Errorf("buyer id is required")
	}

	if reason == "" {
		return nil, fmt.Errorf("reason is required")
	}

	if description == "" {
		return nil, fmt.Errorf("description is required")
	}

	order, err := s.orderRepo.GetOrderByID(ctx, orderID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("order not found")
		}

		return nil, err
	}

	if order.BuyerID != buyerID {
		return nil, fmt.Errorf("only the buyer can create a dispute")
	}

	if order.Status != model.OrderStatusDelivered {
		return nil, fmt.Errorf("dispute can only be created for delivered orders")
	}

	existing, err := s.repo.GetDisputeByOrderID(ctx, orderID)
	if err == nil && existing != nil {
		return nil, fmt.Errorf("dispute already exists for order")
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	if s.escrowClient == nil {
		return nil, fmt.Errorf("escrow client is unavailable")
	}

	escrowID, err := s.escrowClient.GetEscrowIDByAuctionID(ctx, order.AuctionID)
	if err != nil {
		return nil, fmt.Errorf("failed to find escrow: %w", err)
	}

	if err := s.escrowClient.TransitionStatus(ctx, escrowID, "DISPUTED"); err != nil {
		return nil, fmt.Errorf("failed to move escrow to DISPUTED: %w", err)
	}

	dispute := &model.Dispute{
		DisputeID:   uuid.NewString(),
		OrderID:     order.OrderID,
		AuctionID:   order.AuctionID,
		BuyerID:     order.BuyerID,
		SellerID:    order.SellerID,
		Reason:      reason,
		Description: description,
		Status:      model.DisputeStatusOpen,
	}

	if err := s.repo.CreateDispute(ctx, dispute); err != nil {
		return nil, fmt.Errorf("failed to create dispute: %w", err)
	}

	return s.repo.GetDisputeByID(ctx, dispute.DisputeID)
}

func (s *DisputeService) GetDispute(ctx context.Context, disputeID string) (*model.Dispute, error) {
	if disputeID == "" {
		return nil, fmt.Errorf("dispute id is required")
	}

	dispute, err := s.repo.GetDisputeByID(ctx, disputeID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("dispute not found")
		}

		return nil, err
	}

	return dispute, nil
}

func (s *DisputeService) GetDisputeByOrderID(ctx context.Context, orderID string) (*model.Dispute, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	dispute, err := s.repo.GetDisputeByOrderID(ctx, orderID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("dispute not found")
		}

		return nil, err
	}

	return dispute, nil
}

func (s *DisputeService) UpdateDisputeStatus(ctx context.Context, disputeID string, newStatus model.DisputeStatus) (*model.Dispute, error) {
	if disputeID == "" {
		return nil, fmt.Errorf("dispute id is required")
	}

	if newStatus == "" {
		return nil, fmt.Errorf("status is required")
	}

	if newStatus != model.DisputeStatusUnderReview &&
		newStatus != model.DisputeStatusCancelled {
		return nil, fmt.Errorf(
			"status can only be changed to UNDER_REVIEW or CANCELLED",
		)
	}

	dispute, err := s.repo.GetDisputeByID(ctx, disputeID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("dispute not found")
		}

		return nil, err
	}

	if !isValidDisputeStatusTransition(dispute.Status, newStatus) {
		return nil, fmt.Errorf(
			"invalid dispute status transition: %s -> %s",
			dispute.Status,
			newStatus,
		)
	}

	if err := s.repo.UpdateStatus(ctx, disputeID, newStatus); err != nil {
		return nil, err
	}

	return s.repo.GetDisputeByID(ctx, disputeID)
}

func (s *DisputeService) ResolveDispute(ctx context.Context, disputeID string, status model.DisputeStatus, resolution string, resolvedBy string) (*model.Dispute, error) {
	if disputeID == "" {
		return nil, fmt.Errorf("dispute id is required")
	}

	if resolution == "" {
		return nil, fmt.Errorf("resolution is required")
	}

	if resolvedBy == "" {
		return nil, fmt.Errorf("resolved by is required")
	}

	if status != model.DisputeStatusResolvedRefund &&
		status != model.DisputeStatusResolvedSeller {
		return nil, fmt.Errorf("invalid resolution status: %s", status)
	}

	dispute, err := s.repo.GetDisputeByID(ctx, disputeID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("dispute not found")
		}

		return nil, err
	}

	if dispute.Status != model.DisputeStatusUnderReview {
		return nil, fmt.Errorf(
			"dispute can only be resolved from UNDER_REVIEW, current status: %s",
			dispute.Status,
		)
	}

	if _, err := uuid.Parse(resolvedBy); err != nil {
		return nil, fmt.Errorf("invalid resolved by user id")
	}

	if s.escrowClient == nil {
		return nil, fmt.Errorf("escrow client is unavailable")
	}

	escrowID, err := s.escrowClient.GetEscrowIDByAuctionID(ctx, dispute.AuctionID)
	if err != nil {
		return nil, fmt.Errorf("failed to find escrow: %w", err)
	}

	switch status {
	case model.DisputeStatusResolvedRefund:
		if err := s.escrowClient.TransitionStatus(ctx, escrowID, "REFUND_PENDING"); err != nil {
			return nil, fmt.Errorf("failed to move escrow to REFUND_PENDING: %w", err)
		}

	case model.DisputeStatusResolvedSeller:
		if err := s.escrowClient.TransitionStatus(ctx, escrowID, "SETTLEMENT_PENDING"); err != nil {
			return nil, fmt.Errorf("failed to move escrow to SETTLEMENT_PENDING: %w", err)
		}
	}

	resolvedAt := time.Now()

	if err := s.repo.ResolveDispute(
		ctx,
		disputeID,
		status,
		resolution,
		resolvedBy,
		resolvedAt,
	); err != nil {
		return nil, err
	}

	return s.repo.GetDisputeByID(ctx, disputeID)
}

func isValidDisputeStatusTransition(current model.DisputeStatus, next model.DisputeStatus) bool {
	switch current {
	case model.DisputeStatusOpen:
		return next == model.DisputeStatusUnderReview ||
			next == model.DisputeStatusCancelled

	case model.DisputeStatusUnderReview:
		return next == model.DisputeStatusResolvedRefund ||
			next == model.DisputeStatusResolvedSeller

	case model.DisputeStatusResolvedRefund,
		model.DisputeStatusResolvedSeller,
		model.DisputeStatusCancelled:
		return false

	default:
		return false
	}
}
func (s *DisputeService) ListDisputes(ctx context.Context) ([]*model.Dispute, error) {
	return s.repo.ListDisputes(ctx)
}