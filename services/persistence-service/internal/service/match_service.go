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