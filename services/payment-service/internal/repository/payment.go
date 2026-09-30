package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/payment-service/internal/model"
)

type PaymentRepository struct {
	db Querier
}

func NewPaymentRepository(db Querier) *PaymentRepository {
	return &PaymentRepository{db: db}
}

func (r *PaymentRepository) Create(ctx context.Context, payment *model.Payment) error {
	query := `
		INSERT INTO payments (
			payment_id,
			user_id,
			razorpay_order_id,
			razorpay_payment_id,
			amount,
			currency,
			status,
			created_at,
			updated_at
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
	`

	_, err := r.db.Exec(
		ctx,
		query,
		payment.PaymentID,
		payment.UserID,
		payment.RazorpayOrderID,
		payment.RazorpayPaymentID,
		payment.Amount,
		payment.Currency,
		payment.Status,
		payment.CreatedAt,
		payment.UpdatedAt,
	)

	return err
}

func (r *PaymentRepository) GetByID(ctx context.Context, paymentID string) (*model.Payment, error) {
	query := `
	SELECT
		payment_id,
		user_id,
		razorpay_order_id,
		COALESCE(razorpay_payment_id, ''),
		amount,
		currency,
		status,
		created_at,
		updated_at
	FROM payments
	WHERE payment_id = $1
`

	row := r.db.QueryRow(ctx, query, paymentID)

	payment := &model.Payment{}

	if err := row.Scan(
		&payment.PaymentID,
		&payment.UserID,
		&payment.RazorpayOrderID,
		&payment.RazorpayPaymentID,
		&payment.Amount,
		&payment.Currency,
		&payment.Status,
		&payment.CreatedAt,
		&payment.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return payment, nil
}

func (r *PaymentRepository) GetByRazorpayOrderID(ctx context.Context, razorpayOrderID string) (*model.Payment, error) {
	query := `
	SELECT
		payment_id,
		user_id,
		razorpay_order_id,
		COALESCE(razorpay_payment_id, ''),
		amount,
		currency,
		status,
		created_at,
		updated_at
	FROM payments
	WHERE razorpay_order_id = $1
`

	row := r.db.QueryRow(ctx, query, razorpayOrderID)

	payment := &model.Payment{}

	if err := row.Scan(
		&payment.PaymentID,
		&payment.UserID,
		&payment.RazorpayOrderID,
		&payment.RazorpayPaymentID,
		&payment.Amount,
		&payment.Currency,
		&payment.Status,
		&payment.CreatedAt,
		&payment.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return payment, nil
}

func (r *PaymentRepository) GetByRazorpayPaymentID(ctx context.Context, razorpayPaymentID string) (*model.Payment, error) {
	query := `
	SELECT
		payment_id,
		user_id,
		razorpay_order_id,
		COALESCE(razorpay_payment_id, ''),
		amount,
		currency,
		status,
		created_at,
		updated_at
	FROM payments
	WHERE razorpay_payment_id = $1
`

	row := r.db.QueryRow(ctx, query, razorpayPaymentID)

	payment := &model.Payment{}

	if err := row.Scan(
		&payment.PaymentID,
		&payment.UserID,
		&payment.RazorpayOrderID,
		&payment.RazorpayPaymentID,
		&payment.Amount,
		&payment.Currency,
		&payment.Status,
		&payment.CreatedAt,
		&payment.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return payment, nil
}

func (r *PaymentRepository) UpdateStatus(ctx context.Context, paymentID string, status model.PaymentStatus) error {
	query := `
		UPDATE payments
		SET status = $2,
		    updated_at = NOW()
		WHERE payment_id = $1
	`

	_, err := r.db.Exec(ctx, query, paymentID, status)

	return err
}

func (r *PaymentRepository) SetRazorpayPaymentID(ctx context.Context, paymentID, razorpayPaymentID string) error {
	query := `
		UPDATE payments
		SET razorpay_payment_id = $2,
		    updated_at = NOW()
		WHERE payment_id = $1
	`

	_, err := r.db.Exec(ctx, query, paymentID, razorpayPaymentID)

	return err
}