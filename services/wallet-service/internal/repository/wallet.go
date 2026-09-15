package repository

import (
	"context"
	"fmt"

	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/model"
)

type WalletRepository struct {
	db Querier
}

func NewWalletRepository(db Querier) *WalletRepository {
	return &WalletRepository{db: db}
}

func (r *WalletRepository) GetWallet(ctx context.Context, userID string) (*model.Wallet, error) {
	query := `
		SELECT user_id, available_balance, held_balance, created_at
		FROM wallets
		WHERE user_id = $1
	`
	row := r.db.QueryRow(ctx, query, userID)
	w := &model.Wallet{}
	if err := row.Scan(&w.UserID, &w.AvailableBalance, &w.HeldBalance, &w.CreatedAt); err != nil {
		return nil, err
	}
	return w, nil
}
func (r *WalletRepository) GetOrCreateWallet(ctx context.Context, userID string) (*model.Wallet, error) {
	insertQuery := `
		INSERT INTO wallets (user_id, available_balance, held_balance)
		VALUES ($1, 0, 0)
		ON CONFLICT (user_id) DO NOTHING
	`
	if _, err := r.db.Exec(ctx, insertQuery, userID); err != nil {
		return nil, err
	}

	return r.GetWallet(ctx, userID)
}
func (r *WalletRepository) UpdateBalances(ctx context.Context, db Querier, userID string, availableDelta, heldDelta int64) error {
	query := `
		UPDATE wallets
		SET available_balance = available_balance + $1,
		    held_balance = held_balance + $2
		WHERE user_id = $3
	`
	tag, err := db.Exec(ctx, query, availableDelta, heldDelta, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("wallet not found for user %s", userID)
	}
	return nil
}
func (r *WalletRepository) GetWalletForUpdate(ctx context.Context, db Querier, userID string) (*model.Wallet, error) {
	query := `
		SELECT user_id, available_balance, held_balance, created_at
		FROM wallets
		WHERE user_id = $1
		FOR UPDATE
	`

	row := db.QueryRow(ctx, query, userID)

	w := &model.Wallet{}

	if err := row.Scan(
		&w.UserID,
		&w.AvailableBalance,
		&w.HeldBalance,
		&w.CreatedAt,
	); err != nil {
		return nil, err
	}

	return w, nil
}
func (r *WalletRepository) HoldBalance(ctx context.Context, db Querier, userID string, amount int64) error {
	query := `
		UPDATE wallets
		SET available_balance = available_balance - $1,
		    held_balance = held_balance + $1
		WHERE user_id = $2
		  AND available_balance >= $1
	`

	result, err := db.Exec(ctx, query, amount, userID)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return fmt.Errorf("insufficient available balance")
	}

	return nil
}
func (r *WalletRepository) ReleaseBalance(ctx context.Context, db Querier, userID string, amount int64) error {
	query := `
		UPDATE wallets
		SET available_balance = available_balance + $1,
		    held_balance = held_balance - $1
		WHERE user_id = $2
		  AND held_balance >= $1
	`

	result, err := db.Exec(ctx, query, amount, userID)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return fmt.Errorf("insufficient held balance")
	}

	return nil
}
func (r *WalletRepository) DeductBalance(ctx context.Context, db Querier, userID string, amount int64) error {
	query := `
		UPDATE wallets
		SET held_balance = held_balance - $1
		WHERE user_id = $2
		  AND held_balance >= $1
	`

	result, err := db.Exec(ctx, query, amount, userID)
	if err != nil {
		return err
	}

	if result.RowsAffected() == 0 {
		return fmt.Errorf("insufficient held balance")
	}

	return nil
}
