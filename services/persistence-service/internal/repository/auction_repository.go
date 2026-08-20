package repository

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

type AuctionRepository struct {
	db Querier
}

func NewAuctionRepository(db Querier) *AuctionRepository {
	return &AuctionRepository{db: db}
}

func (r *AuctionRepository) CreateAuction(ctx context.Context, auction *model.Auction) error {
	query := `
		INSERT INTO auctions (id, closes_at, status)
		VALUES ($1, $2, $3)
	`
	_, err := r.db.Exec(ctx, query, auction.ID, auction.ClosesAt, auction.Status)
	return err
}

func (r *AuctionRepository) ListActiveAuctions(ctx context.Context) ([]*model.Auction, error) {
	query := `
		SELECT id, closes_at, status, created_at
		FROM auctions
		WHERE status = $1
	`
	rows, err := r.db.Query(ctx, query, model.AuctionStatusOpen)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var auctions []*model.Auction
	for rows.Next() {
		a := &model.Auction{}
		if err := rows.Scan(&a.ID, &a.ClosesAt, &a.Status, &a.CreatedAt); err != nil {
			return nil, err
		}
		auctions = append(auctions, a)
	}
	return auctions, rows.Err()
}
func (r *AuctionRepository) UpdateAuctionCloseTime(ctx context.Context, auctionID string, closesAt time.Time) error {
	query := `
		UPDATE auctions
		SET closes_at = $1
		WHERE id = $2
	`

	_, err := r.db.Exec(ctx, query, closesAt, auctionID)
	return err
}