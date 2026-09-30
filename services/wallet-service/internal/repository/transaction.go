package repository

import (
	"context"

	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/model"
)

type TransactionRepository struct {
	db Querier
}

func NewTransactionRepository(db Querier) *TransactionRepository {
	return &TransactionRepository{db: db}
}

func (r *TransactionRepository) CreateTransaction(ctx context.Context, db Querier, tx *model.WalletTransaction) error {
	query := `
		INSERT INTO wallet_transactions (id, user_id, type, amount, reference_id, created_at)
		VALUES ($1, $2, $3, $4, $5, $6)
	`

	_, err := db.Exec(
		ctx,
		query,
		tx.ID,
		tx.UserID,
		tx.Type,
		tx.Amount,
		tx.ReferenceID,
		tx.CreatedAt,
	)

	return err
}

func (r *TransactionRepository) GetByReferenceAndType(ctx context.Context, db Querier, referenceID string, txType model.TransactionType) (*model.WalletTransaction, error) {
	query := `
		SELECT id, user_id, type, amount, reference_id, created_at
		FROM wallet_transactions
		WHERE reference_id = $1 AND type = $2
	`

	row := db.QueryRow(ctx, query, referenceID, txType)

	tx := &model.WalletTransaction{}

	if err := row.Scan(
		&tx.ID,
		&tx.UserID,
		&tx.Type,
		&tx.Amount,
		&tx.ReferenceID,
		&tx.CreatedAt,
	); err != nil {
		return nil, err
	}

	return tx, nil
}

func (r *TransactionRepository) GetActiveHoldsByUserID(ctx context.Context, db Querier, userID string) ([]*model.WalletTransaction, error) {
	query := `
		WITH latest_bid_transactions AS (
			SELECT DISTINCT ON (split_part(reference_id, ':', 2))
				id,
				user_id,
				type,
				amount,
				reference_id,
				created_at
			FROM wallet_transactions
			WHERE user_id = $1
			  AND reference_id LIKE 'bid:%'
			ORDER BY split_part(reference_id, ':', 2), sequence_id DESC
		)
		SELECT id, user_id, type, amount, reference_id, created_at
		FROM latest_bid_transactions
		WHERE type = $2
		ORDER BY created_at DESC
	`

	rows, err := db.Query(
		ctx,
		query,
		userID,
		model.TransactionTypeBidHold,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var transactions []*model.WalletTransaction

	for rows.Next() {
		tx := &model.WalletTransaction{}

		if err := rows.Scan(
			&tx.ID,
			&tx.UserID,
			&tx.Type,
			&tx.Amount,
			&tx.ReferenceID,
			&tx.CreatedAt,
		); err != nil {
			return nil, err
		}

		transactions = append(transactions, tx)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return transactions, nil
}

func (r *TransactionRepository) GetByUserID(ctx context.Context, db Querier, userID string, limit int, offset int) ([]*model.WalletTransaction, error) {
	query := `
		SELECT id, user_id, type, amount, reference_id, created_at
		FROM wallet_transactions
		WHERE user_id = $1
		ORDER BY created_at DESC
		LIMIT $2 OFFSET $3
	`

	rows, err := db.Query(ctx, query, userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var transactions []*model.WalletTransaction

	for rows.Next() {
		tx := &model.WalletTransaction{}

		if err := rows.Scan(
			&tx.ID,
			&tx.UserID,
			&tx.Type,
			&tx.Amount,
			&tx.ReferenceID,
			&tx.CreatedAt,
		); err != nil {
			return nil, err
		}

		transactions = append(transactions, tx)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return transactions, nil
}
func (r *TransactionRepository) GetTotalByType(ctx context.Context, txType model.TransactionType) (int64, error) {
	query := `
		SELECT COALESCE(SUM(amount), 0)
		FROM wallet_transactions
		WHERE type = $1
	`

	row := r.db.QueryRow(ctx, query, txType)

	var total int64

	if err := row.Scan(&total); err != nil {
		return 0, err
	}

	return total, nil
}