package service

import (
	"context"
	"errors"
	"fmt"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/repository"
)

const (
	StatusHeld          = "HELD"
	StatusDisputed     = "DISPUTED"
	StatusRefundPending = "REFUND_PENDING"
	StatusRefunded     = "REFUNDED"
	StatusSettled      = "SETTLED"
)

// allowedTransitions defines the escrow state machine.
// Terminal states (REFUNDED, SETTLED) intentionally have no outgoing entries.
var allowedTransitions = map[string][]string{
	StatusHeld:     {StatusDisputed, StatusRefunded, StatusSettled},
	StatusDisputed: {StatusRefunded, StatusSettled},
}
func isValidTransition(current, next string) bool {
	for _, status := range allowedTransitions[current] {
		if status == next {
			return true
		}
	}

	return false
}

type EscrowService struct {
	repo         *repository.EscrowRepository
	pool         *pgxpool.Pool
	walletClient pb.WalletServiceClient
}

func NewEscrowService(repo *repository.EscrowRepository, pool *pgxpool.Pool, walletClient pb.WalletServiceClient) *EscrowService {
	return &EscrowService{
		repo:         repo,
		pool:         pool,
		walletClient: walletClient,
	}
}

func (s *EscrowService) CreateEscrow(ctx context.Context, auctionID, matchID, bidID, buyerID, sellerID string, amount int64) (*model.Escrow, error) {
	if amount <= 0 {
		return nil, fmt.Errorf("escrow amount must be positive")
	}

	if auctionID == "" || matchID == "" || bidID == "" || buyerID == "" || sellerID == "" {
		return nil, fmt.Errorf("auction id, match id, bid id, buyer id, and seller id are required")
	}

	existing, err := s.repo.GetEscrowByAuctionID(ctx, s.pool, auctionID)

	if err == nil {
		if existing.MatchID != matchID || existing.Amount != amount {
			return nil, fmt.Errorf("auction already has an escrow with different match/amount")
		}

		return existing, nil
	}

	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}

	e := &model.Escrow{
		EscrowID:  uuid.NewString(),
		AuctionID: auctionID,
		MatchID:   matchID,
		BidID:     bidID,
		BuyerID:   buyerID,
		SellerID:  sellerID,
		Amount:    amount,
		Status:    StatusHeld,
	}

	if err := s.repo.CreateEscrow(ctx, s.pool, e); err != nil {
		return nil, err
	}

	return s.repo.GetEscrowByID(ctx, s.pool, e.EscrowID)
}

func (s *EscrowService) TransitionStatus(ctx context.Context, escrowID, newStatus string) error {
	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if !isValidTransition(current.Status, newStatus) {
		return fmt.Errorf("invalid escrow transition: %s -> %s", current.Status, newStatus)
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(ctx, dbTx, escrowID)
		if err != nil {
			return err
		}

		if !isValidTransition(locked.Status, newStatus) {
			return fmt.Errorf("invalid escrow transition: %s -> %s", locked.Status, newStatus)
		}

		return s.repo.UpdateStatus(ctx, dbTx, escrowID, newStatus)
	})
}

func (s *EscrowService) GetEscrowByAuctionID(ctx context.Context, auctionID string) (*model.Escrow, error) {
	return s.repo.GetEscrowByAuctionID(ctx, s.pool, auctionID)
}
func (s *EscrowService) RefundEscrow(ctx context.Context, escrowID string) error {
	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if current.Status == StatusRefunded {
		return nil
	}

	if current.Status != StatusHeld &&
		current.Status != StatusDisputed &&
		current.Status != StatusRefundPending {
		return fmt.Errorf("escrow cannot be refunded from status: %s", current.Status)
	}

	if current.Status != StatusRefundPending {
		err := database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
			return s.repo.ClaimRefund(ctx, dbTx, escrowID)
		})
		if err != nil {
			return err
		}
	}

	referenceID := fmt.Sprintf("escrow:%s:refund", current.EscrowID)

	resp, err := s.walletClient.Release(ctx, &pb.ReleaseRequest{
		UserId:      current.BuyerID,
		Amount:      current.Amount,
		ReferenceId: referenceID,
	})
	if err != nil {
		return fmt.Errorf("wallet release failed: %w", err)
	}

	if !resp.Success {
		return fmt.Errorf("wallet release rejected: %s", resp.Error)
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(ctx, dbTx, escrowID)
		if err != nil {
			return err
		}

		if locked.Status == StatusRefunded {
			return nil
		}

		if locked.Status != StatusRefundPending {
			return fmt.Errorf("escrow is not pending refund: %s", locked.Status)
		}

		return s.repo.UpdateStatus(ctx, dbTx, escrowID, StatusRefunded)
	})
}