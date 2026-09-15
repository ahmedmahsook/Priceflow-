package repository

import (
	"context"
	"fmt"

	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/model"
)

type EscrowRepository struct {
	db Querier
}

func NewEscrowRepository(db Querier) *EscrowRepository {
	return &EscrowRepository{db: db}
}

func (r *EscrowRepository) CreateEscrow(ctx context.Context, db Querier, e *model.Escrow) error {
	query := `
		INSERT INTO escrows (
			escrow_id,
			auction_id,
			match_id,
			bid_id,
			buyer_id,
			seller_id,
			amount,
			status
		)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`

	_, err := db.Exec(
		ctx,
		query,
		e.EscrowID,
		e.AuctionID,
		e.MatchID,
		e.BidID,
		e.BuyerID,
		e.SellerID,
		e.Amount,
		e.Status,
	)

	return err
}

func (r *EscrowRepository) GetEscrowByID(ctx context.Context, db Querier, escrowID string) (*model.Escrow, error) {
	query := `
		SELECT escrow_id, auction_id, match_id, bid_id, buyer_id, seller_id, amount, status, created_at, updated_at
		FROM escrows
		WHERE escrow_id = $1
	`

	row := db.QueryRow(ctx, query, escrowID)

	e := &model.Escrow{}

	if err := row.Scan(
		&e.EscrowID,
		&e.AuctionID,
		&e.MatchID,
		&e.BidID,
		&e.BuyerID,
		&e.SellerID,
		&e.Amount,
		&e.Status,
		&e.CreatedAt,
		&e.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return e, nil
}

func (r *EscrowRepository) GetEscrowByAuctionID(ctx context.Context, db Querier, auctionID string) (*model.Escrow, error) {
	query := `
		SELECT escrow_id, auction_id, match_id, bid_id, buyer_id, seller_id, amount, status, created_at, updated_at
		FROM escrows
		WHERE auction_id = $1
	`

	row := db.QueryRow(ctx, query, auctionID)

	e := &model.Escrow{}

	if err := row.Scan(
		&e.EscrowID,
		&e.AuctionID,
		&e.MatchID,
		&e.BidID,
		&e.BuyerID,
		&e.SellerID,
		&e.Amount,
		&e.Status,
		&e.CreatedAt,
		&e.UpdatedAt,
	); err != nil {
		return nil, err
	}

	return e, nil
}

func (r *EscrowRepository) UpdateStatus(ctx context.Context, db Querier, escrowID string, newStatus string) error {
	query := `
		UPDATE escrows
		SET status = $1,
		    updated_at = NOW()
		WHERE escrow_id = $2
	`

	tag, err := db.Exec(ctx, query, newStatus, escrowID)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return fmt.Errorf("escrow not found: %s", escrowID)
	}

	return nil
}
func (r *EscrowRepository) ClaimRefund(ctx context.Context, db Querier, escrowID string) error {
	query := `
		UPDATE escrows
		SET status = 'REFUND_PENDING',
		    updated_at = NOW()
		WHERE escrow_id = $1
		  AND status IN ('HELD', 'DISPUTED')
	`

	tag, err := db.Exec(ctx, query, escrowID)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return fmt.Errorf("escrow refund cannot be claimed: %s", escrowID)
	}

	return nil
}