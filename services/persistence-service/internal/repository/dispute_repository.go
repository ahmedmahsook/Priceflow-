package repository

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
)

type DisputeRepository struct {
	db Querier
}

func NewDisputeRepository(db Querier) *DisputeRepository {
	return &DisputeRepository{db: db}
}

func (r *DisputeRepository) CreateDispute(ctx context.Context, d *model.Dispute) error {
	query := `
		INSERT INTO disputes (
			dispute_id,
			order_id,
			auction_id,
			buyer_id,
			seller_id,
			reason,
			description,
			status
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	_, err := r.db.Exec(ctx, query,
		d.DisputeID,
		d.OrderID,
		d.AuctionID,
		d.BuyerID,
		d.SellerID,
		d.Reason,
		d.Description,
		d.Status,
	)

	return err
}

func (r *DisputeRepository) GetDisputeByID(ctx context.Context, disputeID string) (*model.Dispute, error) {
	query := `
		SELECT dispute_id, order_id, auction_id, buyer_id, seller_id,
		       reason, description, status, resolution,
		       resolved_by, resolved_at, created_at, updated_at
		FROM disputes
		WHERE dispute_id = $1
	`

	row := r.db.QueryRow(ctx, query, disputeID)

	return scanDispute(row)
}

func (r *DisputeRepository) GetDisputeByOrderID(ctx context.Context, orderID string) (*model.Dispute, error) {
	query := `
		SELECT dispute_id, order_id, auction_id, buyer_id, seller_id,
		       reason, description, status, resolution,
		       resolved_by, resolved_at, created_at, updated_at
		FROM disputes
		WHERE order_id = $1
	`

	row := r.db.QueryRow(ctx, query, orderID)

	return scanDispute(row)
}

func scanDispute(row pgx.Row) (*model.Dispute, error) {
	d := &model.Dispute{}

	if err := row.Scan(
		&d.DisputeID,
		&d.OrderID,
		&d.AuctionID,
		&d.BuyerID,
		&d.SellerID,
		&d.Reason,
		&d.Description,
		&d.Status,
		&d.Resolution,
		&d.ResolvedBy,
		&d.ResolvedAt,
		&d.CreatedAt,
		&d.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return d, nil
}

func (r *DisputeRepository) UpdateStatus(ctx context.Context, disputeID string, status model.DisputeStatus) error {
	query := `
		UPDATE disputes
		SET status = $2,
		    updated_at = NOW()
		WHERE dispute_id = $1
	`

	result, err := r.db.Exec(ctx, query, disputeID, status)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}

func (r *DisputeRepository) ResolveDispute(
	ctx context.Context,
	disputeID string,
	status model.DisputeStatus,
	resolution string,
	resolvedBy string,
	resolvedAt time.Time,
) error {
	query := `
		UPDATE disputes
		SET status = $2,
		    resolution = $3,
		    resolved_by = $4,
		    resolved_at = $5,
		    updated_at = NOW()
		WHERE dispute_id = $1
		  AND status = 'UNDER_REVIEW'
	`

	result, err := r.db.Exec(
		ctx,
		query,
		disputeID,
		status,
		resolution,
		resolvedBy,
		resolvedAt,
	)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}
func (r *DisputeRepository) ListDisputes(ctx context.Context) ([]*model.Dispute, error) {
	query := `
		SELECT
			dispute_id,
			order_id,
			auction_id,
			buyer_id,
			seller_id,
			reason,
			description,
			status,
			resolution,
			resolved_by,
			resolved_at,
			created_at,
			updated_at
		FROM disputes
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	disputes := make([]*model.Dispute, 0)

	for rows.Next() {
		dispute := &model.Dispute{}

		err := rows.Scan(
			&dispute.DisputeID,
			&dispute.OrderID,
			&dispute.AuctionID,
			&dispute.BuyerID,
			&dispute.SellerID,
			&dispute.Reason,
			&dispute.Description,
			&dispute.Status,
			&dispute.Resolution,
			&dispute.ResolvedBy,
			&dispute.ResolvedAt,
			&dispute.CreatedAt,
			&dispute.UpdatedAt,
		)
		if err != nil {
			return nil, err
		}

		disputes = append(disputes, dispute)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return disputes, nil
}