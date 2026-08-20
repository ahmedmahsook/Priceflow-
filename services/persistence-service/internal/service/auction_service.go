package service

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"
)

type AuctionService struct {
	repo *repository.AuctionRepository
}

func NewAuctionService(pool *pgxpool.Pool) *AuctionService {
	return &AuctionService{repo: repository.NewAuctionRepository(pool)}
}

func (s *AuctionService) CreateAuction(ctx context.Context, closesAt time.Time) (*model.Auction, error) {
	auction := &model.Auction{
    ID:        uuid.NewString(),
    ClosesAt:  closesAt,
    Status:    model.AuctionStatusOpen,
    CreatedAt: time.Now(),
}

	if err := s.repo.CreateAuction(ctx, auction); err != nil {
		return nil, err
	}
	return auction, nil
}

func (s *AuctionService) ListActiveAuctions(ctx context.Context) ([]*model.Auction, error) {
	return s.repo.ListActiveAuctions(ctx)
}
func (s *AuctionService) UpdateAuctionCloseTime(ctx context.Context, auctionID string, closesAt time.Time) error {
	return s.repo.UpdateAuctionCloseTime(ctx, auctionID, closesAt)
}