package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/jackc/pgx/v5"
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
		SELECT escrow_id, auction_id, match_id, bid_id, buyer_id, seller_id, amount, status, created_at, updated_at, protection_started_at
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
		&e.ProtectionStartedAt,
	); err != nil {
		return nil, err
	}

	return e, nil
}

func (r *EscrowRepository) GetEscrowByAuctionID(ctx context.Context, db Querier, auctionID string) (*model.Escrow, error) {
	query := `
		SELECT escrow_id, auction_id, match_id, bid_id, buyer_id, seller_id, amount, status, created_at, updated_at, protection_started_at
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
		&e.ProtectionStartedAt,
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

func (r *EscrowRepository) MarkShipped(ctx context.Context, db Querier, escrowID string) error {
	query := `
		UPDATE escrows
		SET status = 'SHIPPED',
		    updated_at = NOW()
		WHERE escrow_id = $1
	`

	tag, err := db.Exec(
		ctx,
		query,
		escrowID,
	)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return fmt.Errorf("escrow not found: %s", escrowID)
	}

	return nil
}

func (r *EscrowRepository) ClaimSettlement(ctx context.Context, db Querier, escrowID string) error {
	query := `
		UPDATE escrows
		SET status = 'SETTLEMENT_PENDING',
		    updated_at = NOW()
		WHERE escrow_id = $1
		  AND status IN ('SHIPPED', 'DISPUTED')
	`

	tag, err := db.Exec(ctx, query, escrowID)
	if err != nil {
		return err
	}

	if tag.RowsAffected() == 0 {
		return fmt.Errorf("escrow settlement cannot be claimed: %s", escrowID)
	}

	return nil
}
func (r *EscrowRepository) StartProtection(ctx context.Context, db Querier, escrowID string, startedAt time.Time) error {
	query := `
		UPDATE escrows
		SET protection_started_at = $2,
			updated_at = NOW()
		WHERE escrow_id = $1
		  AND status = 'SHIPPED'
		  AND protection_started_at IS NULL
	`

	result, err := db.Exec(ctx, query, escrowID, startedAt)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return pgx.ErrNoRows
	}

	return nil
}
func (r *EscrowRepository) ListEscrows(ctx context.Context) ([]*model.Escrow, error) {
	query := `
		SELECT
			escrow_id,
			auction_id,
			match_id,
			bid_id,
			buyer_id,
			seller_id,
			amount,
			status,
			created_at,
			updated_at,
			protection_started_at
		FROM escrows
		ORDER BY created_at DESC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	escrows := make([]*model.Escrow, 0)

	for rows.Next() {
		escrow := &model.Escrow{}

		err := rows.Scan(
			&escrow.EscrowID,
			&escrow.AuctionID,
			&escrow.MatchID,
			&escrow.BidID,
			&escrow.BuyerID,
			&escrow.SellerID,
			&escrow.Amount,
			&escrow.Status,
			&escrow.CreatedAt,
			&escrow.UpdatedAt,
			&escrow.ProtectionStartedAt,
		)
		if err != nil {
			return nil, err
		}

		escrows = append(escrows, escrow)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return escrows, nil
}
func (r *EscrowRepository) ListEscrowsReadyForSettlement(
    ctx context.Context,
    protectionPeriod time.Duration,
) ([]*model.Escrow, error) {
    query := `
        SELECT
            escrow_id,
            auction_id,
            match_id,
            bid_id,
            buyer_id,
            seller_id,
            amount,
            status,
            created_at,
            updated_at,
            protection_started_at
        FROM escrows
        WHERE status = 'SETTLEMENT_PENDING'
          AND protection_started_at IS NOT NULL
          AND protection_started_at + $1::interval <= NOW()
        ORDER BY protection_started_at ASC
    `

    rows, err := r.db.Query(ctx, query, protectionPeriod.String())
    if err != nil {
        return nil, err
    }
    defer rows.Close()

    escrows := make([]*model.Escrow, 0)

    for rows.Next() {
        escrow := &model.Escrow{}

        if err := rows.Scan(
            &escrow.EscrowID,
            &escrow.AuctionID,
            &escrow.MatchID,
            &escrow.BidID,
            &escrow.BuyerID,
            &escrow.SellerID,
            &escrow.Amount,
            &escrow.Status,
            &escrow.CreatedAt,
            &escrow.UpdatedAt,
            &escrow.ProtectionStartedAt,
        ); err != nil {
            return nil, err
        }

        escrows = append(escrows, escrow)
    }

    if err := rows.Err(); err != nil {
        return nil, err
    }

    return escrows, nil
}
func (r *EscrowRepository) GetSettledAmount(ctx context.Context) (int64, error) {
	query := `
		SELECT COALESCE(SUM(amount), 0)
		FROM escrows
		WHERE status = 'SETTLED'
	`

	row := r.db.QueryRow(ctx, query)

	var total int64

	if err := row.Scan(&total); err != nil {
		return 0, err
	}

	return total, nil
}
func (r *EscrowRepository) ListEscrowsPendingRefund(ctx context.Context) ([]*model.Escrow, error) {
	query := `
		SELECT
			escrow_id,
			auction_id,
			match_id,
			bid_id,
			buyer_id,
			seller_id,
			amount,
			status,
			created_at,
			updated_at,
			protection_started_at
		FROM escrows
		WHERE status = 'REFUND_PENDING'
		ORDER BY updated_at ASC
	`

	rows, err := r.db.Query(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var escrows []*model.Escrow

	for rows.Next() {
		escrow := &model.Escrow{}

		err := rows.Scan(
			&escrow.EscrowID,
			&escrow.AuctionID,
			&escrow.MatchID,
			&escrow.BidID,
			&escrow.BuyerID,
			&escrow.SellerID,
			&escrow.Amount,
			&escrow.Status,
			&escrow.CreatedAt,
			&escrow.UpdatedAt,
			&escrow.ProtectionStartedAt,
		)
		if err != nil {
			return nil, err
		}

		escrows = append(escrows, escrow)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return escrows, nil
}