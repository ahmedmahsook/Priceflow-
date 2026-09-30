package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

type Querier interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}
type BidRepository struct {
	db Querier
}

func NewBidRepository(db Querier) *BidRepository {
	return &BidRepository{db: db}
}

func (r *BidRepository) SaveBid(ctx context.Context, bid *model.Bid) error {
	query := `
		INSERT INTO bids (bid_id, item_id, bidder_id, price, status, sequence_no, submitted_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7)
	`
	_, err := r.db.Exec(ctx, query,
		bid.ID,
		bid.ItemID,
		bid.BidderID,
		bid.Price,
		bid.Status,
		bid.SequenceNo,
		bid.SubmittedAt,
	)
	return err
}
func (r *BidRepository) UpdateStatus(ctx context.Context, bidID string, status string) error {
	query := `
		UPDATE bids SET status = $1 WHERE bid_id = $2
	`
	_, err := r.db.Exec(ctx, query, status, bidID)
	return err
}
func (r *BidRepository) HasBids(ctx context.Context, itemID string) (bool, error) {
	query := `
		SELECT EXISTS (
			SELECT 1
			FROM bids
			WHERE item_id = $1
		)
	`

	var exists bool
	if err := r.db.QueryRow(ctx, query, itemID).Scan(&exists); err != nil {
		return false, err
	}

	return exists, nil
}
func (r *BidRepository) GetBid(ctx context.Context, bidID string) (*model.Bid, error) {
	query := `
		SELECT bid_id, item_id, bidder_id, price, status, sequence_no, submitted_at
		FROM bids
		WHERE bid_id = $1
	`

	row := r.db.QueryRow(ctx, query, bidID)

	bid := &model.Bid{}

	if err := row.Scan(
		&bid.ID,
		&bid.ItemID,
		&bid.BidderID,
		&bid.Price,
		&bid.Status,
		&bid.SequenceNo,
		&bid.SubmittedAt,
	); err != nil {
		return nil, err
	}

	return bid, nil
}
func (r *BidRepository) ListBidsByItemID(ctx context.Context, itemID string) ([]*model.Bid, error) {
	query := `
		SELECT bid_id, item_id, bidder_id, price, status, sequence_no, submitted_at
		FROM bids
		WHERE item_id = $1
		ORDER BY submitted_at DESC, sequence_no DESC
	`

	rows, err := r.db.Query(ctx, query, itemID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	bids := make([]*model.Bid, 0)

	for rows.Next() {
		bid := &model.Bid{}

		if err := rows.Scan(
			&bid.ID,
			&bid.ItemID,
			&bid.BidderID,
			&bid.Price,
			&bid.Status,
			&bid.SequenceNo,
			&bid.SubmittedAt,
		); err != nil {
			return nil, err
		}

		bids = append(bids, bid)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return bids, nil
}