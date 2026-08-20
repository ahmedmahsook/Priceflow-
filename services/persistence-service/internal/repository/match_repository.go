
package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
)

type MatchRepository struct {
	db Querier
}

func NewMatchRepository(db Querier) *MatchRepository {
	return &MatchRepository{db: db}
}

func (r *MatchRepository) SaveMatch(ctx context.Context, match *model.Match) error {
	query := `
		INSERT INTO matches (match_id, item_id, winning_bid_id, matched_at)
		VALUES ($1, $2, $3, $4)
	`
	_, err := r.db.Exec(ctx, query,
		match.MatchID,
		match.ItemID,
		match.WinningBidID,
		match.MatchedAt,
	)
	return err
}