package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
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
	repo               *repository.OrderRepository
	escrowClient       EscrowClient
	notificationClient pb.NotificationServiceClient
}

func NewOrderService(
	repo *repository.OrderRepository,
	escrowClient EscrowClient,
	notificationClient pb.NotificationServiceClient,
) *OrderService {
	return &OrderService{
		repo:               repo,
		escrowClient:       escrowClient,
		notificationClient: notificationClient,
	}
}

func (s *OrderService) CreateOrder(
	ctx context.Context,
	auctionID,
	matchID,
	buyerID,
	sellerID string,
	amount int64,
) (*model.Order, error) {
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

func (s *OrderService) GetOrder(
	ctx context.Context,
	orderID,
	userID string,
) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("order not found")
		}

		return nil, err
	}

	if order.BuyerID != userID && order.SellerID != userID {
		return nil, fmt.Errorf("you are not authorized to view this order")
	}

	return order, nil
}

func (s *OrderService) GetOrderByAuctionID(
	ctx context.Context,
	auctionID,
	userID string,
) (*model.Order, error) {
	if auctionID == "" {
		return nil, fmt.Errorf("auction id is required")
	}

	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	order, err := s.repo.GetOrderByAuctionID(ctx, auctionID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, fmt.Errorf("order not found")
		}

		return nil, err
	}

	if order.BuyerID != userID && order.SellerID != userID {
		return nil, fmt.Errorf("you are not authorized to view this order")
	}

	return order, nil
}

func (s *OrderService) ConfirmOrder(
	ctx context.Context,
	orderID,
	buyerID,
	shippingAddress string,
) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	if buyerID == "" {
		return nil, fmt.Errorf("buyer id is required")
	}

	if shippingAddress == "" {
		return nil, fmt.Errorf("shipping address is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if order.BuyerID != buyerID {
		return nil, fmt.Errorf("only the buyer can confirm this order")
	}

	if order.Status != model.OrderStatusConfirmed {
		return nil, fmt.Errorf(
			"order cannot be confirmed from status %s",
			order.Status,
		)
	}

	if order.ShippingAddress != "" {
		return nil, fmt.Errorf(
			"shipping address has already been confirmed",
		)
	}

	if err := s.repo.ConfirmOrder(
		ctx,
		orderID,
		buyerID,
		shippingAddress,
	); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	// Notify the seller that the buyer confirmed the order.
	s.sendOrderStatusNotification(
		ctx,
		updated.SellerID,
		"Order confirmed",
		"The buyer has confirmed the order and provided a shipping address.",
		updated,
	)

	return updated, nil
}

func (s *OrderService) MarkShipped(
	ctx context.Context,
	orderID,
	sellerID,
	carrier,
	trackingNumber string,
) (*model.Order, error) {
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
		return nil, fmt.Errorf(
			"only the seller can mark this order as shipped",
		)
	}

	if order.Status != model.OrderStatusConfirmed {
		return nil, fmt.Errorf(
			"order cannot be shipped from status %s",
			order.Status,
		)
	}

	if order.ShippingAddress == "" {
		return nil, fmt.Errorf(
			"buyer must confirm the shipping address before the order can be shipped",
		)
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

	// Notify the buyer that the seller shipped the order.
	s.sendOrderStatusNotification(
		ctx,
		updated.BuyerID,
		"Order shipped",
		fmt.Sprintf(
			"Your order has been shipped via %s. Tracking number: %s.",
			carrier,
			trackingNumber,
		),
		updated,
	)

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

func (s *OrderService) MarkDelivered(
	ctx context.Context,
	orderID,
	buyerID string,
) (*model.Order, error) {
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
		return nil, fmt.Errorf(
			"only the buyer can mark this order as delivered",
		)
	}

	if order.Status != model.OrderStatusShipped {
		return nil, fmt.Errorf(
			"order cannot be delivered from status %s",
			order.Status,
		)
	}

	deliveredAt := time.Now()

	if err := s.repo.MarkDelivered(
		ctx,
		orderID,
		deliveredAt,
	); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	// Notify the seller that the buyer marked the order as delivered.
	s.sendOrderStatusNotification(
		ctx,
		updated.SellerID,
		"Order delivered",
		"The buyer has marked the order as delivered.",
		updated,
	)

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

	if err := s.escrowClient.StartProtection(
		ctx,
		escrowID,
	); err != nil {
		log.Printf(
			"CRITICAL: failed to start escrow protection for order %s, escrow %s: %v",
			orderID,
			escrowID,
			err,
		)
	}

	return updated, nil
}

func (s *OrderService) ConfirmReceipt(
	ctx context.Context,
	orderID,
	buyerID string,
) (*model.Order, error) {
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
		return nil, fmt.Errorf(
			"only the buyer can confirm receipt",
		)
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

	// Notify the seller that the buyer confirmed receipt.
	s.sendOrderStatusNotification(
		ctx,
		updated.SellerID,
		"Order completed",
		"The buyer has confirmed receipt. The order is now completed.",
		updated,
	)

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

	if err := s.escrowClient.ClaimSettlement(
		ctx,
		escrowID,
	); err != nil {
		log.Printf(
			"CRITICAL: failed to claim settlement for order %s, escrow %s: %v",
			orderID,
			escrowID,
			err,
		)
	}

	return updated, nil
}

func (s *OrderService) ListOrders(
	ctx context.Context,
) ([]*model.Order, error) {
	return s.repo.ListOrders(ctx)
}

func (s *OrderService) ListMyOrders(
	ctx context.Context,
	userID string,
) ([]*model.Order, error) {
	if userID == "" {
		return nil, fmt.Errorf("user id is required")
	}

	return s.repo.ListMyOrders(ctx, userID)
}

func (s *OrderService) RefundOrder(
	ctx context.Context,
	orderID string,
) (*model.Order, error) {
	if orderID == "" {
		return nil, fmt.Errorf("order id is required")
	}

	order, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	if order.Status != model.OrderStatusDelivered {
		return nil, fmt.Errorf(
			"order cannot be refunded from status %s",
			order.Status,
		)
	}

	if err := s.repo.RefundOrder(ctx, orderID); err != nil {
		return nil, err
	}

	updated, err := s.repo.GetOrderByID(ctx, orderID)
	if err != nil {
		return nil, err
	}

	// Notify the buyer about the refund.
	s.sendRefundNotification(
		ctx,
		updated.BuyerID,
		updated,
	)

	// Notify the seller as well so both parties know the order was refunded.
	s.sendRefundNotification(
		ctx,
		updated.SellerID,
		updated,
	)

	return updated, nil
}

func (s *OrderService) sendOrderStatusNotification(
	ctx context.Context,
	userID,
	title,
	message string,
	order *model.Order,
) {
	if s.notificationClient == nil {
		log.Printf(
			"notification client unavailable for order %s",
			order.OrderID,
		)
		return
	}

	_, err := s.notificationClient.CreateNotification(
		ctx,
		&pb.CreateNotificationRequest{
			UserId:        userID,
			Type:          "ORDER_STATUS",
			Title:         title,
			Message:       message,
			ReferenceType: "ORDER",
			ReferenceId:   order.OrderID,
		},
	)
	if err != nil {
		log.Printf(
			"failed to create order status notification for user %s, order %s: %v",
			userID,
			order.OrderID,
			err,
		)
	}
}

func (s *OrderService) sendRefundNotification(
	ctx context.Context,
	userID string,
	order *model.Order,
) {
	if s.notificationClient == nil {
		log.Printf(
			"notification client unavailable for refund of order %s",
			order.OrderID,
		)
		return
	}

	_, err := s.notificationClient.CreateNotification(
		ctx,
		&pb.CreateNotificationRequest{
			UserId:        userID,
			Type:          "REFUND",
			Title:         "Order refunded",
			Message:       "The order has been refunded.",
			ReferenceType: "ORDER",
			ReferenceId:   order.OrderID,
		},
	)
	if err != nil {
		log.Printf(
			"failed to create refund notification for user %s, order %s: %v",
			userID,
			order.OrderID,
			err,
		)
	}
}