package service

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
	"github.com/jackc/pgx/v5/pgxpool"
)

type BidService struct {
	pool *pgxpool.Pool
}

func NewBidService(pool *pgxpool.Pool) *BidService {
	return &BidService{pool: pool}
}

func (s *BidService) PlaceBidWithEvent(ctx context.Context, bid *model.Bid, event *model.Event) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	bidRepo := repository.NewBidRepository(tx)
	eventRepo := repository.NewEventRepository(tx)

	if err := bidRepo.SaveBid(ctx, bid); err != nil {
		return err
	}
	if err := eventRepo.SaveEvent(ctx, event); err != nil {
		return err
	}

	return tx.Commit(ctx)
}
func (s *BidService) CancelBidWithEvent(ctx context.Context, bidID string, status string, event *model.Event) error {
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	bidRepo := repository.NewBidRepository(tx)
	eventRepo := repository.NewEventRepository(tx)

	if err := bidRepo.UpdateStatus(ctx, bidID, status); err != nil {
		return err
	}
	if err := eventRepo.SaveEvent(ctx, event); err != nil {
		return err
	}

	return tx.Commit(ctx)
}
func (s *BidService) GetBid(ctx context.Context, bidID string) (*model.Bid, error) {
	bidRepo := repository.NewBidRepository(s.pool)

	return bidRepo.GetBid(ctx, bidID)
}
func (s *BidService) ListBidsByItemID(ctx context.Context, itemID string) ([]*model.Bid, error) {
	bidRepo := repository.NewBidRepository(s.pool)

	return bidRepo.ListBidsByItemID(ctx, itemID)
}