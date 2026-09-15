// internal/service/match_service.go
package service

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
	"github.com/jackc/pgx/v5/pgxpool"
)

type MatchService struct {
	pool *pgxpool.Pool
}

func NewMatchService(pool *pgxpool.Pool) *MatchService {
	return &MatchService{pool: pool}
}

func (s *MatchService) SaveMatch(ctx context.Context, match *model.Match) error {
	matchRepo := repository.NewMatchRepository(s.pool)
	return matchRepo.SaveMatch(ctx, match)
}
func (s *MatchService) GetMatchByItemID(ctx context.Context, itemID string) (*model.Match, error) {
	matchRepo := repository.NewMatchRepository(s.pool)
	return matchRepo.GetMatchByItemID(ctx, itemID)
}
func (s *MatchService) ListMatches(ctx context.Context) ([]*model.Match, error) {
	matchRepo := repository.NewMatchRepository(s.pool)
	return matchRepo.ListMatches(ctx)
}

func (s *MatchService) GetMatch(ctx context.Context, matchID string) (*model.Match, error) {
	matchRepo := repository.NewMatchRepository(s.pool)
	return matchRepo.GetMatch(ctx, matchID)
}
