package repository

import (
	"context"
	"time"

	"github.com/ahmedmahsook/priceflow/services/persistence-service/internal/model"
	"github.com/jackc/pgx/v5"
)

type AuctionRepository struct {
	db Querier
}

func NewAuctionRepository(db Querier) *AuctionRepository {
	return &AuctionRepository{db: db}
}

func (r *AuctionRepository) CreateAuction(ctx context.Context, auction *model.Auction) error {
	query := `
		INSERT INTO auctions (
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status
		)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
	`

	_, err := r.db.Exec(
		ctx,
		query,
		auction.ID,
		auction.SellerID,
		auction.Title,
		auction.Description,
		auction.ImageURL,
		auction.StartingPrice,
		auction.StartAt,
		auction.ClosesAt,
		auction.Status,
	)

	return err
}

func (r *AuctionRepository) GetAuction(ctx context.Context, auctionID string) (*model.Auction, error) {
	query := `
		SELECT
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status,
			created_at
		FROM auctions
		WHERE id = $1
	`

	rows, err := r.db.Query(ctx, query, auctionID)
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

	auction := &model.Auction{}

	if err := rows.Scan(
		&auction.ID,
		&auction.SellerID,
		&auction.Title,
		&auction.Description,
		&auction.ImageURL,
		&auction.StartingPrice,
		&auction.StartAt,
		&auction.ClosesAt,
		&auction.Status,
		&auction.CreatedAt,
	); err != nil {
		return nil, err
	}

	return auction, nil
}

func (r *AuctionRepository) ListActiveAuctions(ctx context.Context) ([]*model.Auction, error) {
	query := `
		SELECT
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status,
			created_at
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

		if err := rows.Scan(
			&a.ID,
			&a.SellerID,
			&a.Title,
			&a.Description,
			&a.ImageURL,
			&a.StartingPrice,
			&a.StartAt,
			&a.ClosesAt,
			&a.Status,
			&a.CreatedAt,
		); err != nil {
			return nil, err
		}

		auctions = append(auctions, a)
	}

	return auctions, rows.Err()
}

func (r *AuctionRepository) UpdateAuctionCloseTime(
	ctx context.Context,
	auctionID string,
	closesAt time.Time,
) error {
	query := `
		UPDATE auctions
		SET closes_at = $1
		WHERE id = $2
	`

	_, err := r.db.Exec(ctx, query, closesAt, auctionID)

	return err
}

func (r *AuctionRepository) UpdateAuctionStatus(
	ctx context.Context,
	auctionID string,
	status model.AuctionStatus,
) error {
	query := `
		UPDATE auctions
		SET status = $1
		WHERE id = $2
	`

	_, err := r.db.Exec(ctx, query, status, auctionID)

	return err
}

func (r *AuctionRepository) ListScheduledDue(
	ctx context.Context,
	now time.Time,
) ([]*model.Auction, error) {
	query := `
		SELECT
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status,
			created_at
		FROM auctions
		WHERE status = $1
		  AND start_at <= $2
	`

	rows, err := r.db.Query(
		ctx,
		query,
		model.AuctionStatusScheduled,
		now,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var auctions []*model.Auction

	for rows.Next() {
		a := &model.Auction{}

		if err := rows.Scan(
			&a.ID,
			&a.SellerID,
			&a.Title,
			&a.Description,
			&a.ImageURL,
			&a.StartingPrice,
			&a.StartAt,
			&a.ClosesAt,
			&a.Status,
			&a.CreatedAt,
		); err != nil {
			return nil, err
		}

		auctions = append(auctions, a)
	}

	return auctions, rows.Err()
}

func (r *AuctionRepository) ListUpcomingAuctions(
	ctx context.Context,
	now time.Time,
) ([]*model.Auction, error) {
	query := `
		SELECT
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status,
			created_at
		FROM auctions
		WHERE status = $1
		  AND start_at > $2
		ORDER BY start_at ASC
	`

	rows, err := r.db.Query(
		ctx,
		query,
		model.AuctionStatusScheduled,
		now,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var auctions []*model.Auction

	for rows.Next() {
		a := &model.Auction{}

		if err := rows.Scan(
			&a.ID,
			&a.SellerID,
			&a.Title,
			&a.Description,
			&a.ImageURL,
			&a.StartingPrice,
			&a.StartAt,
			&a.ClosesAt,
			&a.Status,
			&a.CreatedAt,
		); err != nil {
			return nil, err
		}

		auctions = append(auctions, a)
	}

	return auctions, rows.Err()
}

func (r *AuctionRepository) ListAllAuctions(
	ctx context.Context,
) ([]*model.Auction, error) {
	query := `
	SELECT id,seller_id,title,description,COALESCE(image_url,''),starting_price,start_at,closes_at,status,created_at
	FROM auctions
	ORDER BY created_at DESC
`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var auctions []*model.Auction

	for rows.Next() {
		a := &model.Auction{}

		if err := rows.Scan(
			&a.ID,
			&a.SellerID,
			&a.Title,
			&a.Description,
			&a.ImageURL,
			&a.StartingPrice,
			&a.StartAt,
			&a.ClosesAt,
			&a.Status,
			&a.CreatedAt,
		); err != nil {
			return nil, err
		}

		auctions = append(auctions, a)
	}

	return auctions, rows.Err()
}
func (r *AuctionRepository) ListClosedAuctions(ctx context.Context) ([]*model.Auction, error) {
	query := `
		SELECT
			id,
			seller_id,
			title,
			description,
			image_url,
			starting_price,
			start_at,
			closes_at,
			status,
			created_at
		FROM auctions
		WHERE status = $1
	`

	rows, err := r.db.Query(ctx, query, model.AuctionStatusClosed)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var auctions []*model.Auction

	for rows.Next() {
		a := &model.Auction{}

		if err := rows.Scan(
			&a.ID,
			&a.SellerID,
			&a.Title,
			&a.Description,
			&a.ImageURL,
			&a.StartingPrice,
			&a.StartAt,
			&a.ClosesAt,
			&a.Status,
			&a.CreatedAt,
		); err != nil {
			return nil, err
		}

		auctions = append(auctions, a)
	}

	return auctions, rows.Err()
}