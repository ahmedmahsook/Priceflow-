package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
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
func (r *MatchRepository) GetMatchByItemID(ctx context.Context, itemID string) (*model.Match, error) {
	query := `
		SELECT match_id, item_id, winning_bid_id, matched_at
		FROM matches
		WHERE item_id = $1
	`

	rows, err := r.db.Query(ctx, query, itemID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	if !rows.Next() {
		if err := rows.Err(); err != nil {
			return nil, err
		}
		return nil, pgx.ErrNoRows
	}

	match := &model.Match{}

	if err := rows.Scan(
		&match.MatchID,
		&match.ItemID,
		&match.WinningBidID,
		&match.MatchedAt,
	); err != nil {
		return nil, err
	}

	return match, nil
}
func (r *MatchRepository) ListMatches(ctx context.Context) ([]*model.Match, error) {
	query := `
		SELECT match_id, item_id, winning_bid_id, matched_at
		FROM matches
		ORDER BY matched_at DESC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var matches []*model.Match
	for rows.Next() {
		m := &model.Match{}
		if err := rows.Scan(
			&m.MatchID,
			&m.ItemID,
			&m.WinningBidID,
			&m.MatchedAt,
		); err != nil {
			return nil, err
		}
		matches = append(matches, m)
	}

	return matches, rows.Err()
}

func (r *MatchRepository) GetMatch(ctx context.Context, matchID string) (*model.Match, error) {
	query := `
		SELECT match_id, item_id, winning_bid_id, matched_at
		FROM matches
		WHERE match_id = $1
	`

	rows, err := r.db.Query(ctx, query, matchID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	if !rows.Next() {
		if err := rows.Err(); err != nil {
			return nil, err
		}
		return nil, pgx.ErrNoRows
	}

	match := &model.Match{}
	if err := rows.Scan(
		&match.MatchID,
		&match.ItemID,
		&match.WinningBidID,
		&match.MatchedAt,
	); err != nil {
		return nil, err
	}

	return match, nil
}
