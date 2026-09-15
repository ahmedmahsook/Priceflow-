package service

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/repository"
)

type AuctionService struct {
	repo    *repository.AuctionRepository
	bidRepo *repository.BidRepository
}

func NewAuctionService(pool *pgxpool.Pool) *AuctionService {
	return &AuctionService{
		repo:    repository.NewAuctionRepository(pool),
		bidRepo: repository.NewBidRepository(pool),
	}
}

func (s *AuctionService) CreateAuction(
	ctx context.Context,
	sellerID string,
	title string,
	description string,
	imageURL string,
	startingPrice int64,
	startAt time.Time,
	closesAt time.Time,
) (*model.Auction, error) {
	if sellerID == "" {
		return nil, fmt.Errorf("seller id is required")
	}

	if title == "" {
		return nil, fmt.Errorf("title is required")
	}

	if startingPrice <= 0 {
		return nil, fmt.Errorf("starting price must be greater than zero")
	}

	if !startAt.Before(closesAt) {
		return nil, fmt.Errorf("start time must be before close time")
	}

	now := time.Now()

	status := model.AuctionStatusScheduled

	if !startAt.After(now) {
		status = model.AuctionStatusOpen
	}

	auction := &model.Auction{
		ID:            uuid.NewString(),
		SellerID:      sellerID,
		Title:         title,
		Description:   description,
		ImageURL:      imageURL,
		StartingPrice: startingPrice,
		StartAt:       startAt,
		ClosesAt:      closesAt,
		Status:        status,
		CreatedAt:     now,
	}

	if err := s.repo.CreateAuction(ctx, auction); err != nil {
		return nil, err
	}

	return auction, nil
}

func (s *AuctionService) ListActiveAuctions(
	ctx context.Context,
) ([]*model.Auction, error) {
	return s.repo.ListActiveAuctions(ctx)
}

func (s *AuctionService) UpdateAuctionCloseTime(
	ctx context.Context,
	auctionID string,
	closesAt time.Time,
) error {
	return s.repo.UpdateAuctionCloseTime(ctx, auctionID, closesAt)
}

func (s *AuctionService) ListScheduledDue(
	ctx context.Context,
	now time.Time,
) ([]*model.Auction, error) {
	return s.repo.ListScheduledDue(ctx, now)
}

func (s *AuctionService) UpdateAuctionStatus(
	ctx context.Context,
	auctionID string,
	status model.AuctionStatus,
) error {
	return s.repo.UpdateAuctionStatus(ctx, auctionID, status)
}

func (s *AuctionService) GetAuction(
	ctx context.Context,
	auctionID string,
) (*model.Auction, error) {
	return s.repo.GetAuction(ctx, auctionID)
}

func (s *AuctionService) ListUpcomingAuctions(
	ctx context.Context,
	now time.Time,
) ([]*model.Auction, error) {
	return s.repo.ListUpcomingAuctions(ctx, now)
}

func (s *AuctionService) ListAllAuctions(
	ctx context.Context,
) ([]*model.Auction, error) {
	return s.repo.ListAllAuctions(ctx)
}

func (s *AuctionService) CancelAuction(
	ctx context.Context,
	auctionID string,
) error {
	auction, err := s.repo.GetAuction(ctx, auctionID)
	if err != nil {
		return err
	}

	if auction.Status != model.AuctionStatusScheduled &&
		auction.Status != model.AuctionStatusOpen {
		return fmt.Errorf("auction cannot be cancelled in current status")
	}

	hasBids, err := s.bidRepo.HasBids(ctx, auctionID)
	if err != nil {
		return err
	}

	if hasBids {
		return fmt.Errorf("auction cannot be cancelled because it has bids")
	}

	return s.repo.UpdateAuctionStatus(
		ctx,
		auctionID,
		model.AuctionStatusCancelled,
	)
}
func (s *AuctionService) ListClosedAuctions(
	ctx context.Context,
) ([]*model.Auction, error) {
	return s.repo.ListClosedAuctions(ctx)
}