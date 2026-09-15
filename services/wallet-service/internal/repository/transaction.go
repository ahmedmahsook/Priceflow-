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
	_, err := db.Exec(ctx, query, tx.ID, tx.UserID, tx.Type, tx.Amount, tx.ReferenceID, tx.CreatedAt)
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
		SELECT h.id, h.user_id, h.type, h.amount, h.reference_id, h.created_at
		FROM wallet_transactions h
		WHERE h.user_id = $1
		  AND h.type = $2
		  AND NOT EXISTS (
			  SELECT 1
			  FROM wallet_transactions closer
			  WHERE closer.user_id = h.user_id
			    AND closer.type IN ($3, $4)
			    AND split_part(closer.reference_id, ':', 2) = split_part(h.reference_id, ':', 2)
		  )
		ORDER BY h.created_at DESC
	`

	rows, err := db.Query(
		ctx,
		query,
		userID,
		model.TransactionTypeHold,
		model.TransactionTypeRelease,
		model.TransactionTypeDeduct,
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