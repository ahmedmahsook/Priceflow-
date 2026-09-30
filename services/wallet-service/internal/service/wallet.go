package service

import (
	"context"
	"errors"
	"fmt"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/wallet-service/internal/repository"
)

type WalletService struct {
	repo             *repository.WalletRepository
	transactionRepo  *repository.TransactionRepository
	pool             *pgxpool.Pool
	platformWalletID string
}

func NewWalletService(repo *repository.WalletRepository, transactionRepo *repository.TransactionRepository, pool *pgxpool.Pool, platformWalletID string) *WalletService {
	return &WalletService{
		repo:             repo,
		transactionRepo:  transactionRepo,
		pool:             pool,
		platformWalletID: platformWalletID,
	}
}

func (s *WalletService) GetWallet(ctx context.Context, userID string) (*model.Wallet, error) {
	return s.repo.GetWallet(ctx, userID)
}

func (s *WalletService) GetOrCreateWallet(ctx context.Context, userID string) (*model.Wallet, error) {
	return s.repo.GetOrCreateWallet(ctx, userID)
}

func (s *WalletService) Deposit(ctx context.Context, userID string, amount int64, referenceID string) error {
	if amount <= 0 {
		return fmt.Errorf("deposit amount must be positive")
	}

	if referenceID == "" {
		return fmt.Errorf("reference id is required")
	}

	if _, err := s.repo.GetOrCreateWallet(ctx, userID); err != nil {
		return err
	}

	existingTx, err := s.transactionRepo.GetByReferenceAndType(
		ctx,
		s.pool,
		referenceID,
		model.TransactionTypeWalletRecharge,
	)
	if err == nil {
		if existingTx.UserID != userID || existingTx.Amount != amount {
			return fmt.Errorf("reference id already used")
		}

		return nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		if err := s.repo.UpdateBalances(ctx, dbTx, userID, amount, 0); err != nil {
			return err
		}

		txRecord := &model.WalletTransaction{
			ID:          uuid.NewString(),
			UserID:      userID,
			Type:        model.TransactionTypeWalletRecharge,
			Amount:      amount,
			ReferenceID: referenceID,
			CreatedAt:   time.Now(),
		}

		if err := s.transactionRepo.CreateTransaction(ctx, dbTx, txRecord); err != nil {
			return err
		}

		return nil
	})
}
func (s *WalletService) SellerPayout(ctx context.Context, userID string, amount int64, referenceID string) error {
	return s.depositWithType(
		ctx,
		userID,
		amount,
		referenceID,
		model.TransactionTypeSellerPayout,
	)
}

func (s *WalletService) PlatformFee(ctx context.Context, userID string, amount int64, referenceID string) error {
	return s.depositWithType(
		ctx,
		userID,
		amount,
		referenceID,
		model.TransactionTypePlatformFee,
	)
}
func (s *WalletService) depositWithType(ctx context.Context, userID string, amount int64, referenceID string, transactionType model.TransactionType) error {
	if amount <= 0 {
		return fmt.Errorf("deposit amount must be positive")
	}

	if referenceID == "" {
		return fmt.Errorf("reference id is required")
	}

	if _, err := s.repo.GetOrCreateWallet(ctx, userID); err != nil {
		return err
	}

	existingTx, err := s.transactionRepo.GetByReferenceAndType(
		ctx,
		s.pool,
		referenceID,
		transactionType,
	)
	if err == nil {
		if existingTx.UserID != userID || existingTx.Amount != amount {
			return fmt.Errorf("reference id already used")
		}

		return nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		if err := s.repo.UpdateBalances(ctx, dbTx, userID, amount, 0); err != nil {
			return err
		}

		txRecord := &model.WalletTransaction{
			ID:          uuid.NewString(),
			UserID:      userID,
			Type:        transactionType,
			Amount:      amount,
			ReferenceID: referenceID,
			CreatedAt:   time.Now(),
		}

		if err := s.transactionRepo.CreateTransaction(ctx, dbTx, txRecord); err != nil {
			return err
		}

		return nil
	})
}
func (s *WalletService) Hold(ctx context.Context, userID string, amount int64, referenceID string) error {
	if amount <= 0 {
		return fmt.Errorf("hold amount must be positive")
	}

	if referenceID == "" {
		return fmt.Errorf("reference id is required")
	}

	if _, err := s.repo.GetOrCreateWallet(ctx, userID); err != nil {
		return err
	}

	existingTx, err := s.transactionRepo.GetByReferenceAndType(
		ctx,
		s.pool,
		referenceID,
		model.TransactionTypeBidHold,
	)
	if err == nil {
		if existingTx.UserID != userID || existingTx.Amount != amount {
			return fmt.Errorf("reference id already used")
		}

		return nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		if err := s.repo.HoldBalance(ctx, dbTx, userID, amount); err != nil {
			return err
		}

		txRecord := &model.WalletTransaction{
			ID:          uuid.NewString(),
			UserID:      userID,
			Type:        model.TransactionTypeBidHold,
			Amount:      amount,
			ReferenceID: referenceID,
			CreatedAt:   time.Now(),
		}

		if err := s.transactionRepo.CreateTransaction(ctx, dbTx, txRecord); err != nil {
			return err
		}

		return nil
	})
}

func (s *WalletService) Release(ctx context.Context, userID string, amount int64, referenceID string) error {
	if amount <= 0 {
		return fmt.Errorf("release amount must be positive")
	}

	if referenceID == "" {
		return fmt.Errorf("reference id is required")
	}

	if _, err := s.repo.GetOrCreateWallet(ctx, userID); err != nil {
		return err
	}

	existingTx, err := s.transactionRepo.GetByReferenceAndType(
		ctx,
		s.pool,
		referenceID,
		model.TransactionTypeHoldRelease,
	)
	if err == nil {
		if existingTx.UserID != userID || existingTx.Amount != amount {
			return fmt.Errorf("reference id already used")
		}

		return nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		if err := s.repo.ReleaseBalance(ctx, dbTx, userID, amount); err != nil {
			return err
		}

		txRecord := &model.WalletTransaction{
			ID:          uuid.NewString(),
			UserID:      userID,
			Type:        model.TransactionTypeHoldRelease,
			Amount:      amount,
			ReferenceID: referenceID,
			CreatedAt:   time.Now(),
		}

		if err := s.transactionRepo.CreateTransaction(ctx, dbTx, txRecord); err != nil {
			return err
		}

		return nil
	})
}

func (s *WalletService) Deduct(ctx context.Context, userID string, amount int64, referenceID string) error {
	if amount <= 0 {
		return fmt.Errorf("deduct amount must be positive")
	}

	if referenceID == "" {
		return fmt.Errorf("reference id is required")
	}

	if _, err := s.repo.GetOrCreateWallet(ctx, userID); err != nil {
		return err
	}

	existingTx, err := s.transactionRepo.GetByReferenceAndType(
		ctx,
		s.pool,
		referenceID,
		model.TransactionTypeEscrowDeduct,
	)
	if err == nil {
		if existingTx.UserID != userID || existingTx.Amount != amount {
			return fmt.Errorf("reference id already used")
		}

		return nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return err
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		if err := s.repo.DeductBalance(ctx, dbTx, userID, amount); err != nil {
			return err
		}

		txRecord := &model.WalletTransaction{
			ID:          uuid.NewString(),
			UserID:      userID,
			Type:        model.TransactionTypeEscrowDeduct,
			Amount:      amount,
			ReferenceID: referenceID,
			CreatedAt:   time.Now(),
		}

		if err := s.transactionRepo.CreateTransaction(ctx, dbTx, txRecord); err != nil {
			return err
		}

		return nil
	})
}

func (s *WalletService) GetActiveHolds(ctx context.Context, userID string) ([]*model.WalletTransaction, error) {
	return s.transactionRepo.GetActiveHoldsByUserID(
		ctx,
		s.pool,
		userID,
	)
}

func (s *WalletService) GetTransactions(ctx context.Context, userID string, limit int, offset int) ([]*model.WalletTransaction, error) {
	return s.transactionRepo.GetByUserID(
		ctx,
		s.pool,
		userID,
		limit,
		offset,
	)
}

func (s *WalletService) GetPlatformWallet(ctx context.Context) (*model.Wallet, error) {
	if s.platformWalletID == "" {
		return nil, fmt.Errorf("platform wallet id is not configured")
	}

	return s.repo.GetWallet(ctx, s.platformWalletID)
}
func (s *WalletService) GetTotalByTransactionType(ctx context.Context, txType string) (int64, error) {
	return s.transactionRepo.GetTotalByType(
		ctx,
		model.TransactionType(txType),
	)
}