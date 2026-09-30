package repository

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
)

type OrderRepository struct {
	db Querier
}

func NewOrderRepository(db Querier) *OrderRepository {
	return &OrderRepository{db: db}
}

func (r *OrderRepository) CreateOrder(ctx context.Context, o *model.Order) error {
	query := `
		INSERT INTO orders (
			order_id,
			auction_id,
			match_id,
			buyer_id,
			seller_id,
			amount,
			status
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`

	_, err := r.db.Exec(ctx, query,
		o.OrderID,
		o.AuctionID,
		o.MatchID,
		o.BuyerID,
		o.SellerID,
		o.Amount,
		o.Status,
	)

	return err
}

func (r *OrderRepository) GetOrderByID(ctx context.Context, orderID string) (*model.Order, error) {
	query := `
		SELECT order_id, auction_id, match_id, buyer_id, seller_id, amount, status,
		       shipping_address, carrier, tracking_number, shipped_at, delivered_at,
		       created_at, updated_at
		FROM orders
		WHERE order_id = $1
	`

	row := r.db.QueryRow(ctx, query, orderID)

	return scanOrder(row)
}

func (r *OrderRepository) GetOrderByAuctionID(ctx context.Context, auctionID string) (*model.Order, error) {
	query := `
		SELECT order_id, auction_id, match_id, buyer_id, seller_id, amount, status,
		       shipping_address, carrier, tracking_number, shipped_at, delivered_at,
		       created_at, updated_at
		FROM orders
		WHERE auction_id = $1
	`

	row := r.db.QueryRow(ctx, query, auctionID)

	return scanOrder(row)
}

func scanOrder(row pgx.Row) (*model.Order, error) {
	o := &model.Order{}

	if err := row.Scan(
		&o.OrderID,
		&o.AuctionID,
		&o.MatchID,
		&o.BuyerID,
		&o.SellerID,
		&o.Amount,
		&o.Status,
		&o.ShippingAddress,
		&o.Carrier,
		&o.TrackingNumber,
		&o.ShippedAt,
		&o.DeliveredAt,
		&o.CreatedAt,
		&o.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return o, nil
}
func (r *OrderRepository) ConfirmOrder(ctx context.Context, orderID, buyerID, shippingAddress string) error {
	query := `
		UPDATE orders
		SET shipping_address = $3,
			updated_at = NOW()
		WHERE order_id = $1
		  AND buyer_id = $2
		  AND status = 'CONFIRMED'
		  AND (shipping_address IS NULL OR shipping_address = '')
	`

	result, err := r.db.Exec(ctx, query,
		orderID,
		buyerID,
		shippingAddress,
	)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}
func (r *OrderRepository) MarkShipped(ctx context.Context, orderID, carrier, trackingNumber string, shippedAt time.Time) error {
    query := `
        UPDATE orders
        SET status = 'SHIPPED',
            carrier = $2,
            tracking_number = $3,
            shipped_at = $4,
            updated_at = NOW()
        WHERE order_id = $1
          AND status = 'CONFIRMED'
    `

    result, err := r.db.Exec(ctx, query,
        orderID,
        carrier,
        trackingNumber,
        shippedAt,
    )
    if err != nil {
        return err
    }

    if result.RowsAffected() == 0 {
        return pgx.ErrNoRows
    }

    return nil
}
func (r *OrderRepository) MarkDelivered(ctx context.Context, orderID string, deliveredAt time.Time) error {
	query := `
		UPDATE orders
		SET status = 'DELIVERED',
			delivered_at = $2,
			updated_at = NOW()
		WHERE order_id = $1
		  AND status = 'SHIPPED'
	`

	result, err := r.db.Exec(ctx, query, orderID, deliveredAt)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}
func (r *OrderRepository) ConfirmReceipt(ctx context.Context, orderID string) error {
	query := `
		UPDATE orders
		SET status = 'COMPLETED',
			updated_at = NOW()
		WHERE order_id = $1
		  AND status = 'DELIVERED'
	`

	result, err := r.db.Exec(ctx, query, orderID)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}
func (r *OrderRepository) ListOrders(ctx context.Context) ([]*model.Order, error) {
	query := `
		SELECT
			order_id,
			auction_id,
			match_id,
			buyer_id,
			seller_id,
			amount,
			status,
			shipping_address,
			carrier,
			tracking_number,
			shipped_at,
			delivered_at,
			created_at,
			updated_at
		FROM orders
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	orders := make([]*model.Order, 0)

	for rows.Next() {
		var order model.Order

		err := rows.Scan(
			&order.OrderID,
			&order.AuctionID,
			&order.MatchID,
			&order.BuyerID,
			&order.SellerID,
			&order.Amount,
			&order.Status,
			&order.ShippingAddress,
			&order.Carrier,
			&order.TrackingNumber,
			&order.ShippedAt,
			&order.DeliveredAt,
			&order.CreatedAt,
			&order.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}

		orders = append(orders, &order)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return orders, nil
}
func (r *OrderRepository) ListMyOrders(ctx context.Context, userID string) ([]*model.Order, error) {
	query := `
		SELECT
			order_id,
			auction_id,
			match_id,
			buyer_id,
			seller_id,
			amount,
			status,
			shipping_address,
			carrier,
			tracking_number,
			shipped_at,
			delivered_at,
			created_at,
			updated_at
		FROM orders
		WHERE buyer_id = $1 OR seller_id = $1
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	orders := make([]*model.Order, 0)

	for rows.Next() {
		order := &model.Order{}

		if err := rows.Scan(
			&order.OrderID,
			&order.AuctionID,
			&order.MatchID,
			&order.BuyerID,
			&order.SellerID,
			&order.Amount,
			&order.Status,
			&order.ShippingAddress,
			&order.Carrier,
			&order.TrackingNumber,
			&order.ShippedAt,
			&order.DeliveredAt,
			&order.CreatedAt,
			&order.UpdatedAt,
		); err != nil {
			return nil, err
		}

		orders = append(orders, order)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return orders, nil
}
func (r *OrderRepository) RefundOrder(ctx context.Context, orderID string) error {
	query := `
		UPDATE orders
		SET status = 'REFUNDED',
			updated_at = NOW()
		WHERE order_id = $1
		  AND status = 'DELIVERED'
	`

	result, err := r.db.Exec(ctx, query, orderID)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}