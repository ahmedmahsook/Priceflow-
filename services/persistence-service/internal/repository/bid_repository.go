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