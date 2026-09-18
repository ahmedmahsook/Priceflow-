package service

import (
	"context"
	"fmt"
	"testing"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
	"github.com/stretchr/testify/require"
)

const testDBURL = "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable"

type fakeEscrowClient struct {
	escrowID              string
	getEscrowIDError      error
	markShippedError      error
	markShippedCalled     bool
	markedEscrowID        string
	startProtectionError  error
	startProtectionCalled bool
	protectedEscrowID     string
	claimSettlementError  error
	claimSettlementCalled bool
	claimedEscrowID       string
}

func (f *fakeEscrowClient) GetEscrowIDByAuctionID(ctx context.Context, auctionID string) (string, error) {
	if f.getEscrowIDError != nil {
		return "", f.getEscrowIDError
	}

	return f.escrowID, nil
}

func (f *fakeEscrowClient) MarkShipped(ctx context.Context, escrowID string) error {
	f.markShippedCalled = true
	f.markedEscrowID = escrowID

	return f.markShippedError
}

func (f *fakeEscrowClient) StartProtection(ctx context.Context, escrowID string) error {
	f.startProtectionCalled = true
	f.protectedEscrowID = escrowID

	return f.startProtectionError
}

func (f *fakeEscrowClient) ClaimSettlement(ctx context.Context, escrowID string) error {
	f.claimSettlementCalled = true
	f.claimedEscrowID = escrowID

	return f.claimSettlementError
}

func TestOrderService_MarkShipped(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID: "99999999-9999-9999-9999-999999999999",
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "11111111-1111-1111-1111-111111111111",
		AuctionID: "22222222-2222-2222-2222-222222222222",
		MatchID:   "33333333-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkShipped(
		ctx,
		order.OrderID,
		order.SellerID,
		"DHL",
		"DHL123456789",
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusShipped, result.Status)
	require.Equal(t, "DHL", result.Carrier)
	require.Equal(t, "DHL123456789", result.TrackingNumber)
	require.NotNil(t, result.ShippedAt)

	require.True(t, escrowClient.markShippedCalled)
	require.Equal(
		t,
		"99999999-9999-9999-9999-999999999999",
		escrowClient.markedEscrowID,
	)
}

func TestOrderService_MarkShipped_WrongSeller(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	order := &model.Order{
		OrderID:   "99999999-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		AuctionID: "99999999-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		MatchID:   "99999999-cccc-cccc-cccc-cccccccccccc",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkShipped(
		ctx,
		order.OrderID,
		"66666666-6666-6666-6666-666666666666",
		"DHL",
		"DHL123456789",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(
		t,
		"only the seller can mark this order as shipped",
		err.Error(),
	)
}

func TestOrderService_MarkShipped_InvalidStatus(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	order := &model.Order{
		OrderID:   "66666666-6666-6666-6666-666666666666",
		AuctionID: "77777777-7777-7777-7777-777777777777",
		MatchID:   "88888888-8888-8888-8888-888888888888",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkShipped(
		ctx,
		order.OrderID,
		order.SellerID,
		"DHL",
		"DHL987654321",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Contains(t, err.Error(), "cannot be shipped")
}

func TestOrderService_MarkShipped_MissingOrderID(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkShipped(
		ctx,
		"",
		"55555555-5555-5555-5555-555555555555",
		"DHL",
		"DHL123456789",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "order id is required", err.Error())
}

func TestOrderService_MarkShipped_MissingSellerID(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkShipped(
		ctx,
		"11111111-1111-1111-1111-111111111111",
		"",
		"DHL",
		"DHL123456789",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "seller id is required", err.Error())
}

func TestOrderService_MarkShipped_MissingCarrier(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkShipped(
		ctx,
		"11111111-1111-1111-1111-111111111111",
		"55555555-5555-5555-5555-555555555555",
		"",
		"DHL123456789",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "carrier is required", err.Error())
}

func TestOrderService_MarkShipped_MissingTrackingNumber(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkShipped(
		ctx,
		"11111111-1111-1111-1111-111111111111",
		"55555555-5555-5555-5555-555555555555",
		"DHL",
		"",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "tracking number is required", err.Error())
}

func TestOrderService_MarkShipped_EscrowLookupFails(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		getEscrowIDError: fmt.Errorf("escrow service unavailable"),
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		AuctionID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		MatchID:   "cccccccc-cccc-cccc-cccc-cccccccccccc",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkShipped(
		ctx,
		order.OrderID,
		order.SellerID,
		"DHL",
		"DHL123456789",
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusShipped, result.Status)
	require.False(t, escrowClient.markShippedCalled)
}

func TestOrderService_MarkShipped_EscrowMarkShippedFails(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID:         "99999999-9999-9999-9999-999999999999",
		markShippedError: fmt.Errorf("escrow service unavailable"),
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "dddddddd-dddd-dddd-dddd-dddddddddddd",
		AuctionID: "eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee",
		MatchID:   "ffffffff-ffff-ffff-ffff-ffffffffffff",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkShipped(
		ctx,
		order.OrderID,
		order.SellerID,
		"DHL",
		"DHL987654321",
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusShipped, result.Status)
	require.True(t, escrowClient.markShippedCalled)

	require.Equal(
		t,
		"99999999-9999-9999-9999-999999999999",
		escrowClient.markedEscrowID,
	)
}

func TestOrderService_MarkDelivered(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID: "99999999-9999-9999-9999-999999999999",
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "aaaaaaaa-1111-1111-1111-111111111111",
		AuctionID: "bbbbbbbb-2222-2222-2222-222222222222",
		MatchID:   "cccccccc-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkDelivered(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusDelivered, result.Status)
	require.NotNil(t, result.DeliveredAt)

	require.True(t, escrowClient.startProtectionCalled)
	require.Equal(
		t,
		"99999999-9999-9999-9999-999999999999",
		escrowClient.protectedEscrowID,
	)
}

func TestOrderService_MarkDelivered_WrongBuyer(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	order := &model.Order{
		OrderID:   "99999999-dddd-dddd-dddd-dddddddddddd",
		AuctionID: "99999999-eeee-eeee-eeee-eeeeeeeeeeee",
		MatchID:   "99999999-ffff-ffff-ffff-ffffffffffff",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkDelivered(
		ctx,
		order.OrderID,
		"66666666-6666-6666-6666-666666666666",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(
		t,
		"only the buyer can mark this order as delivered",
		err.Error(),
	)
}

func TestOrderService_MarkDelivered_EscrowLookupFails(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		getEscrowIDError: fmt.Errorf("escrow service unavailable"),
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "bbbbbbbb-1111-1111-1111-111111111111",
		AuctionID: "cccccccc-2222-2222-2222-222222222222",
		MatchID:   "dddddddd-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkDelivered(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusDelivered, result.Status)
	require.False(t, escrowClient.startProtectionCalled)
}

func TestOrderService_MarkDelivered_EscrowStartProtectionFails(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID:             "99999999-9999-9999-9999-999999999999",
		startProtectionError: fmt.Errorf("escrow service unavailable"),
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "eeeeeeee-1111-1111-1111-111111111111",
		AuctionID: "ffffffff-2222-2222-2222-222222222222",
		MatchID:   "aaaaaaaa-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkDelivered(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusDelivered, result.Status)
	require.True(t, escrowClient.startProtectionCalled)

	require.Equal(
		t,
		"99999999-9999-9999-9999-999999999999",
		escrowClient.protectedEscrowID,
	)
}

func TestOrderService_MarkDelivered_InvalidStatus(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	order := &model.Order{
		OrderID:   "dddddddd-1111-1111-1111-111111111111",
		AuctionID: "eeeeeeee-2222-2222-2222-222222222222",
		MatchID:   "ffffffff-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.MarkDelivered(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Contains(t, err.Error(), "cannot be delivered")
}

func TestOrderService_MarkDelivered_MissingOrderID(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkDelivered(
		ctx,
		"",
		"44444444-4444-4444-4444-444444444444",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "order id is required", err.Error())
}

func TestOrderService_MarkDelivered_MissingBuyerID(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.MarkDelivered(
		ctx,
		"aaaaaaaa-1111-1111-1111-111111111111",
		"",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "buyer id is required", err.Error())
}

func TestOrderService_ConfirmReceipt(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID: "99999999-9999-9999-9999-999999999999",
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		AuctionID: "22222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		MatchID:   "33333333-cccc-cccc-cccc-cccccccccccc",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusDelivered,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.ConfirmReceipt(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusCompleted, result.Status)

	require.True(t, escrowClient.claimSettlementCalled)
	require.Equal(
		t,
		"99999999-9999-9999-9999-999999999999",
		escrowClient.claimedEscrowID,
	)
}

func TestOrderService_ConfirmReceipt_WrongBuyer(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	order := &model.Order{
		OrderID:   "99999999-1111-1111-1111-111111111111",
		AuctionID: "99999999-2222-2222-2222-222222222222",
		MatchID:   "99999999-3333-3333-3333-333333333333",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusDelivered,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.ConfirmReceipt(
		ctx,
		order.OrderID,
		"66666666-6666-6666-6666-666666666666",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(
		t,
		"only the buyer can confirm receipt",
		err.Error(),
	)
}

func TestOrderService_ConfirmReceipt_MissingBuyerID(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	service := NewOrderService(repo, nil)

	result, err := service.ConfirmReceipt(
		ctx,
		"11111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		"",
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Equal(t, "buyer id is required", err.Error())
}

func TestOrderService_ConfirmReceipt_InvalidStatus(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)
	escrowClient := &fakeEscrowClient{}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "66666666-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		AuctionID: "77777777-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		MatchID:   "88888888-cccc-cccc-cccc-cccccccccccc",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusShipped,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.ConfirmReceipt(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.Error(t, err)
	require.Nil(t, result)
	require.Contains(t, err.Error(), "cannot be completed")

	require.False(t, escrowClient.claimSettlementCalled)
}

func TestOrderService_ConfirmReceipt_EscrowClaimFails(t *testing.T) {
	ctx := context.Background()

	pool, err := database.Connect(ctx, testDBURL)
	require.NoError(t, err)
	defer pool.Close()

	repo := repository.NewOrderRepository(pool)

	escrowClient := &fakeEscrowClient{
		escrowID:             "99999999-9999-9999-9999-999999999999",
		claimSettlementError: fmt.Errorf("escrow service unavailable"),
	}

	service := NewOrderService(repo, escrowClient)

	order := &model.Order{
		OrderID:   "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
		AuctionID: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
		MatchID:   "cccccccc-cccc-cccc-cccc-cccccccccccc",
		BuyerID:   "44444444-4444-4444-4444-444444444444",
		SellerID:  "55555555-5555-5555-5555-555555555555",
		Amount:    10000,
		Status:    model.OrderStatusDelivered,
	}

	_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)

	err = repo.CreateOrder(ctx, order)
	require.NoError(t, err)

	t.Cleanup(func() {
		_, _ = pool.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	result, err := service.ConfirmReceipt(
		ctx,
		order.OrderID,
		order.BuyerID,
	)

	require.NoError(t, err)
	require.NotNil(t, result)

	require.Equal(t, model.OrderStatusCompleted, result.Status)
	require.True(t, escrowClient.claimSettlementCalled)
}