package repository_test

import (
	"context"
	"testing"


	"github.com/google/uuid"
	"github.com/stretchr/testify/require"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
)

func TestOrderRepository(t *testing.T) {
	ctx := context.Background()

	db, err := database.Connect(ctx, "postgres://priceflow:priceflow@localhost:5433/priceflow?sslmode=disable")
	require.NoError(t, err)
	defer db.Close()

	repo := repository.NewOrderRepository(db)

	order := &model.Order{
		OrderID:   uuid.NewString(),
		AuctionID: uuid.NewString(),
		MatchID:   uuid.NewString(),
		BuyerID:   uuid.NewString(),
		SellerID:  uuid.NewString(),
		Amount:    10000,
		Status:    model.OrderStatusConfirmed,
	}

	t.Cleanup(func() {
		_, _ = db.Exec(ctx, "DELETE FROM orders WHERE order_id = $1", order.OrderID)
	})

	t.Run("CreateOrder", func(t *testing.T) {
		err := repo.CreateOrder(ctx, order)
		require.NoError(t, err)
	})

	t.Run("GetOrderByID", func(t *testing.T) {
		got, err := repo.GetOrderByID(ctx, order.OrderID)

		require.NoError(t, err)
		require.Equal(t, order.OrderID, got.OrderID)
		require.Equal(t, order.AuctionID, got.AuctionID)
		require.Equal(t, order.MatchID, got.MatchID)
		require.Equal(t, order.BuyerID, got.BuyerID)
		require.Equal(t, order.SellerID, got.SellerID)
		require.Equal(t, order.Amount, got.Amount)
		require.Equal(t, order.Status, got.Status)
	})

	t.Run("GetOrderByAuctionID", func(t *testing.T) {
		got, err := repo.GetOrderByAuctionID(ctx, order.AuctionID)

		require.NoError(t, err)
		require.Equal(t, order.OrderID, got.OrderID)
		require.Equal(t, order.AuctionID, got.AuctionID)
		require.Equal(t, order.MatchID, got.MatchID)
		require.Equal(t, order.BuyerID, got.BuyerID)
		require.Equal(t, order.SellerID, got.SellerID)
		require.Equal(t, order.Amount, got.Amount)
		require.Equal(t, order.Status, got.Status)
	})

	
}