package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
)

type EscrowClient interface {
	GetEscrowIDByAuctionID(context.Context, string) (string, error)
	MarkShipped(context.Context, string) error
	StartProtection(context.Context, string) error
	ClaimSettlement(context.Context, string) error
}

type OrderService struct {
	repo         *repository.OrderRepository
	escrowClient EscrowClient
}

func NewOrderService(repo *repository.OrderRepository, escrowClient EscrowClient) *OrderService {
	return &OrderService{
		repo:         repo,
		escrowClient: escrowClient,
	}
}

func (s *OrderService) CreateOrder(ctx context.Context, auctionID, matchID, buyerID, sellerID string, amount int64) (*model.Order, error) {
	if auctionID == "" {
		return nil, fmt.Errorf("auction id is required")
	}

	if matchID == "" {
		return nil, fmt.Errorf("match id is required")
	}

	if buyerID == "" {
		return nil, fmt.Errorf("buyer id is required")
	}

	if sellerID == "" {
		return nil, fmt.Errorf("seller id is required")
	}

	if amount <= 0 {
		return nil, fmt.Errorf("amount must be greater than zero")
	}

	order := &model.Order{
		OrderID:  uuid.NewString(),
		AuctionID: auctionID,
		MatchID:   matchID,
		BuyerID:   buyerID,
		SellerID:  sellerID,
		Amount:    amount,
		Status:    model.OrderStatusConfirmed,
	}

	if err := s.repo.CreateOrder(ctx, order); err != nil {
		return nil, err
	}

	return s.repo.GetOrderByID(ctx, order.OrderID)
}

func (s *OrderService) GetOrder(ctx context.Context, orderID string) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("order not found")
		}

		return nil, err
	}

	return order, nil
}

func (s *OrderService) GetOrderByAuctionID(ctx context.Context, auctionID string) (*model.Order, error) {
	if auctionID == "" {
		return nil, fmt.Errorf("auction id is required")
	}

	order, err := s.repo.GetOrderByAuctionID(ctx, auctionID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("order not found")
		}

		return nil, err
	}

	return order, nil
}

func (s *OrderService) MarkShipped(ctx context.Context, orderID, sellerID, carrier, trackingNumber string) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if sellerID == "" {
		return nil, fmt.Errorf("seller id is required")
	}

	if carrier == "" {
		return nil, fmt.Errorf("carrier is required")
	}

	if trackingNumber == "" {
		return nil, fmt.Errorf("tracking number is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if order.SellerID != sellerID {
		return nil, fmt.Errorf("only the seller can mark this order as shipped")
	}

	if order.Status != model.OrderStatusConfirmed {
		return nil, fmt.Errorf("order cannot be shipped from status %s", order.Status)
	}

	shippedAt := time.Now()

	if err := s.repo.MarkShipped(
		ctx,
		orderID,
		carrier,
		trackingNumber,
		shippedAt,
	); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if s.escrowClient == nil {
		log.Printf(
			"CRITICAL: order %s marked SHIPPED but escrow client is unavailable for auction %s",
			orderID,
			updated.AuctionID,
		)

		return updated, nil
	}

	escrowID, err := s.escrowClient.GetEscrowIDByAuctionID(
		ctx,
		updated.AuctionID,
	)
	if err != nil {
		log.Printf(
			"CRITICAL: order %s marked SHIPPED but failed to find escrow for auction %s: %v",
			orderID,
			updated.AuctionID,
			err,
		)

		return updated, nil
	}

	if err := s.escrowClient.MarkShipped(ctx, escrowID); err != nil {
		log.Printf(
			"CRITICAL: order %s marked SHIPPED but failed to sync escrow %s to SHIPPED: %v",
			orderID,
			escrowID,
			err,
		)
	}

	return updated, nil
}

func (s *OrderService) MarkDelivered(ctx context.Context, orderID, buyerID string) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if buyerID == "" {
		return nil, fmt.Errorf("buyer id is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if order.BuyerID != buyerID {
		return nil, fmt.Errorf("only the buyer can mark this order as delivered")
	}

	if order.Status != model.OrderStatusShipped {
		return nil, fmt.Errorf("order cannot be delivered from status %s", order.Status)
	}

	deliveredAt := time.Now()

	if err := s.repo.MarkDelivered(ctx, orderID, deliveredAt); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if s.escrowClient == nil {
		log.Printf(
			"CRITICAL: escrow client is nil after order %s was marked delivered",
			orderID,
		)

		return updated, nil
	}

	escrowID, err := s.escrowClient.GetEscrowIDByAuctionID(
		ctx,
		updated.AuctionID,
	)
	if err != nil {
		log.Printf(
			"CRITICAL: failed to get escrow for delivered order %s: %v",
			orderID,
			err,
		)

		return updated, nil
	}

	if err := s.escrowClient.StartProtection(ctx, escrowID); err != nil {
		log.Printf(
			"CRITICAL: failed to start escrow protection for order %s, escrow %s: %v",
			orderID,
			escrowID,
			err,
		)
	}

	return updated, nil
}

func (s *OrderService) ConfirmReceipt(ctx context.Context, orderID, buyerID string) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if buyerID == "" {
		return nil, fmt.Errorf("buyer id is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if order.BuyerID != buyerID {
		return nil, fmt.Errorf("only the buyer can confirm receipt")
	}

	if order.Status != model.OrderStatusDelivered {
		return nil, fmt.Errorf(
			"order cannot be completed from status %s",
			order.Status,
		)
	}

	if err := s.repo.ConfirmReceipt(ctx, orderID); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if s.escrowClient == nil {
		log.Printf(
			"CRITICAL: escrow client is nil after order %s was completed",
			orderID,
		)

		return updated, nil
	}

	escrowID, err := s.escrowClient.GetEscrowIDByAuctionID(
		ctx,
		updated.AuctionID,
	)
	if err != nil {
		log.Printf(
			"CRITICAL: failed to get escrow for completed order %s: %v",
			orderID,
			err,
		)

		return updated, nil
	}

	if err := s.escrowClient.ClaimSettlement(ctx, escrowID); err != nil {
		log.Printf(
			"CRITICAL: failed to claim settlement for order %s, escrow %s: %v",
			orderID,
			escrowID,
			err,
		)
	}

	return updated, nil
}
func (s *OrderService) ListOrders(ctx context.Context) ([]*model.Order, error) {
	return s.repo.ListOrders(ctx)
}