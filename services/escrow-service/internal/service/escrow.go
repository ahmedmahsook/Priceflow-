package service

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	"github.com/google/uuid"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	pb "github.com/ahmedmahsook/priceflow/proto/gen"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/database"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/model"
	"github.com/ahmedmahsook/priceflow/services/escrow-service/internal/repository"
)

const (
	StatusHeld              = "HELD"
	StatusDisputed          = "DISPUTED"
	StatusRefundPending     = "REFUND_PENDING"
	StatusRefunded          = "REFUNDED"
	StatusSettled           = "SETTLED"
	StatusShipped           = "SHIPPED"
	StatusSettlementPending = "SETTLEMENT_PENDING"
)

// allowedTransitions defines the escrow state machine.
// Terminal states (REFUNDED, SETTLED) intentionally have no outgoing entries.
var allowedTransitions = map[string][]string{
	StatusHeld:              {StatusShipped, StatusDisputed, StatusRefunded},
	StatusShipped:           {StatusDisputed, StatusSettlementPending, StatusRefunded},
	StatusDisputed:          {StatusSettlementPending, StatusRefundPending},
	StatusSettlementPending: {StatusSettled},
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
	repo               *repository.EscrowRepository
	pool               *pgxpool.Pool
	walletClient       pb.WalletServiceClient
	protectionPeriod   time.Duration
	platformFeePercent int64
	platformWalletID   string
}

func NewEscrowService(
	repo *repository.EscrowRepository,
	pool *pgxpool.Pool,
	walletClient pb.WalletServiceClient,
	protectionPeriod time.Duration,
	platformFeePercent int64,
	platformWalletID string,
) *EscrowService {
	return &EscrowService{
		repo:               repo,
		pool:               pool,
		walletClient:       walletClient,
		protectionPeriod:   protectionPeriod,
		platformFeePercent: platformFeePercent,
		platformWalletID:   platformWalletID,
	}
}

func (s *EscrowService) CreateEscrow(
	ctx context.Context,
	auctionID,
	matchID,
	bidID,
	buyerID,
	sellerID string,
	amount int64,
) (*model.Escrow, error) {
	if amount <= 0 {
		return nil, fmt.Errorf("escrow amount must be positive")
	}

	if auctionID == "" ||
		matchID == "" ||
		bidID == "" ||
		buyerID == "" ||
		sellerID == "" {
		return nil, fmt.Errorf(
			"auction id, match id, bid id, buyer id, and seller id are required",
		)
	}

	existing, err := s.repo.GetEscrowByAuctionID(ctx, s.pool, auctionID)

	if err == nil {
		if existing.MatchID != matchID || existing.Amount != amount {
			return nil, fmt.Errorf(
				"auction already has an escrow with different match/amount",
			)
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

func (s *EscrowService) TransitionStatus(
	ctx context.Context,
	escrowID,
	newStatus string,
) error {
	if newStatus == StatusShipped {
		return fmt.Errorf("use MarkShipped to transition escrow to SHIPPED")
	}

	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if !isValidTransition(current.Status, newStatus) {
		return fmt.Errorf(
			"invalid escrow transition: %s -> %s",
			current.Status,
			newStatus,
		)
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(ctx, dbTx, escrowID)
		if err != nil {
			return err
		}

		if !isValidTransition(locked.Status, newStatus) {
			return fmt.Errorf(
				"invalid escrow transition: %s -> %s",
				locked.Status,
				newStatus,
			)
		}

		return s.repo.UpdateStatus(ctx, dbTx, escrowID, newStatus)
	})
}

func (s *EscrowService) GetEscrowByAuctionID(
	ctx context.Context,
	auctionID string,
) (*model.Escrow, error) {
	return s.repo.GetEscrowByAuctionID(ctx, s.pool, auctionID)
}

func (s *EscrowService) RefundEscrow(
	ctx context.Context,
	escrowID string,
) error {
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
		return fmt.Errorf(
			"escrow cannot be refunded from status: %s",
			current.Status,
		)
	}

	if current.Status != StatusRefundPending {
		err := database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
			return s.repo.ClaimRefund(ctx, dbTx, escrowID)
		})
		if err != nil {
			return err
		}
	}

	referenceID := fmt.Sprintf(
		"bid:%s:refund",
		current.BidID,
	)

	resp, err := s.walletClient.Release(ctx, &pb.ReleaseRequest{
		UserId:      current.BuyerID,
		Amount:      current.Amount,
		ReferenceId: referenceID,
	})
	if err != nil {
		return fmt.Errorf(
			"wallet release failed: %w",
			err,
		)
	}

	if !resp.Success {
		return fmt.Errorf(
			"wallet release rejected: %s",
			resp.Error,
		)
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
			return fmt.Errorf(
				"escrow is not pending refund: %s",
				locked.Status,
			)
		}

		return s.repo.UpdateStatus(
			ctx,
			dbTx,
			escrowID,
			StatusRefunded,
		)
	})
}

func (s *EscrowService) MarkShipped(
	ctx context.Context,
	escrowID string,
) error {
	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if current.Status != StatusHeld {
		return fmt.Errorf(
			"escrow cannot be marked shipped from status: %s",
			current.Status,
		)
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(ctx, dbTx, escrowID)
		if err != nil {
			return err
		}

		if locked.Status != StatusHeld {
			return fmt.Errorf(
				"escrow cannot be marked shipped from status: %s",
				locked.Status,
			)
		}

		return s.repo.MarkShipped(
			ctx,
			dbTx,
			escrowID,
		)
	})
}

func (s *EscrowService) IsProtectionPeriodOver(
	escrow *model.Escrow,
	now time.Time,
) bool {
	if escrow.ProtectionStartedAt == nil {
		return false
	}

	return !now.Before(
		escrow.ProtectionStartedAt.Add(s.protectionPeriod),
	)
}

func (s *EscrowService) CalculateSettlementAmount(
	amount int64,
) (int64, int64, error) {
	if amount <= 0 {
		return 0, 0, fmt.Errorf(
			"settlement amount must be positive",
		)
	}

	if s.platformFeePercent < 0 {
		return 0, 0, fmt.Errorf(
			"platform fee percent cannot be negative",
		)
	}

	platformFee := amount * s.platformFeePercent / 100
	sellerAmount := amount - platformFee

	return sellerAmount, platformFee, nil
}

func (s *EscrowService) SettleEscrow(
	ctx context.Context,
	escrowID string,
) error {
	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	// If escrow is SHIPPED or DISPUTED,
	// verify the protection period before settlement.
	if current.Status == StatusShipped ||
		current.Status == StatusDisputed {

		if !s.IsProtectionPeriodOver(current, time.Now()) {
			return fmt.Errorf("escrow protection period is not over")
		}

		// Claim settlement.
		if err := s.repo.ClaimSettlement(
			ctx,
			s.pool,
			escrowID,
		); err != nil {
			return err
		}

		// Reload escrow after claiming settlement.
		current, err = s.repo.GetEscrowByID(
			ctx,
			s.pool,
			escrowID,
		)
		if err != nil {
			return err
		}
	}

	// Settlement must be in SETTLEMENT_PENDING.
	if current.Status != StatusSettlementPending {
		return fmt.Errorf(
			"escrow is not ready for settlement: status=%s",
			current.Status,
		)
	}

	// ---------------------------------------------------------
	// 1. Deduct winning amount from buyer.
	// ---------------------------------------------------------

	_, err = s.walletClient.Deduct(ctx, &pb.DeductRequest{
		UserId:      current.BuyerID,
		Amount:      current.Amount,
		ReferenceId: "bid:" + current.BidID + ":deduct",
	})
	if err != nil {
		return err
	}

	// ---------------------------------------------------------
	// 2. Calculate seller amount and platform fee.
	// ---------------------------------------------------------

	sellerAmount, platformFee, err := s.CalculateSettlementAmount(
		current.Amount,
	)
	if err != nil {
		return err
	}

	// ---------------------------------------------------------
	// 3. Deposit seller amount.
	// ---------------------------------------------------------

	_, err = s.walletClient.SellerPayout(ctx, &pb.SellerPayoutRequest{
		UserId:      current.SellerID,
		Amount:      sellerAmount,
		ReferenceId: "escrow:" + current.EscrowID + ":seller_payout",
	})
	if err != nil {
		return err
	}

	// ---------------------------------------------------------
	// 4. Deposit platform fee.
	// ---------------------------------------------------------

	_, err = s.walletClient.PlatformFee(ctx, &pb.PlatformFeeRequest{
		UserId:      s.platformWalletID,
		Amount:      platformFee,
		ReferenceId: "escrow:" + current.EscrowID + ":platform_fee",
	})
	if err != nil {
		return err
	}

	if err := s.repo.UpdateStatus(
		ctx,
		s.pool,
		escrowID,
		StatusSettled,
	); err != nil {
		return err
	}

	return nil
}

func (s *EscrowService) ClaimSettlement(
	ctx context.Context,
	escrowID string,
) error {
	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if current.Status != StatusShipped &&
		current.Status != StatusDisputed {
		return fmt.Errorf(
			"escrow cannot be settled from status: %s",
			current.Status,
		)
	}

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(
			ctx,
			dbTx,
			escrowID,
		)
		if err != nil {
			return err
		}

		if locked.Status != StatusShipped &&
			locked.Status != StatusDisputed {
			return fmt.Errorf(
				"escrow cannot be settled from status: %s",
				locked.Status,
			)
		}

		return s.repo.ClaimSettlement(
			ctx,
			dbTx,
			escrowID,
		)
	})
}

func (s *EscrowService) StartProtection(
	ctx context.Context,
	escrowID string,
) error {
	if escrowID == "" {
		return errors.New("escrow id is required")
	}

	current, err := s.repo.GetEscrowByID(ctx, s.pool, escrowID)
	if err != nil {
		return err
	}

	if current.Status != StatusShipped {
		return fmt.Errorf(
			"protection cannot start from status: %s",
			current.Status,
		)
	}

	if current.ProtectionStartedAt != nil {
		return fmt.Errorf("protection period has already started")
	}

	startedAt := time.Now()

	return database.WithTransaction(ctx, s.pool, func(dbTx pgx.Tx) error {
		locked, err := s.repo.GetEscrowByID(ctx, dbTx, escrowID)
		if err != nil {
			return err
		}

		if locked.Status != StatusShipped {
			return fmt.Errorf("protection cannot start from status: %s", locked.Status)
		}

		if locked.ProtectionStartedAt != nil {
			return fmt.Errorf("protection period has already started")
		}

		return s.repo.StartProtection(ctx, dbTx, escrowID, startedAt)
	})
}

func (s *EscrowService) ListEscrows(ctx context.Context) ([]*model.Escrow, error) {
	return s.repo.ListEscrows(ctx)
}

func (s *EscrowService) ProcessExpiredSettlements(ctx context.Context) {
	escrows, err := s.repo.ListEscrowsReadyForSettlement(
		ctx,
		s.protectionPeriod,
	)
	if err != nil {
		log.Printf("failed to find escrows ready for settlement: %v", err)
		return
	}

	for _, escrow := range escrows {
		if err := s.SettleEscrow(ctx, escrow.EscrowID); err != nil {
			log.Printf(
				"failed to settle escrow %s for auction %s: %v",
				escrow.EscrowID,
				escrow.AuctionID,
				err,
			)
			continue
		}

		log.Printf(
			"escrow %s settled successfully for auction %s",
			escrow.EscrowID,
			escrow.AuctionID,
		)
	}
}
func (s *EscrowService) ProcessPendingRefunds(ctx context.Context) {
	escrows, err := s.repo.ListEscrowsPendingRefund(ctx)
	if err != nil {
		log.Printf("failed to list pending refunds: %v", err)
		return
	}

	for _, escrow := range escrows {
		if err := s.RefundEscrow(ctx, escrow.EscrowID); err != nil {
			log.Printf(
				"failed to refund escrow %s for auction %s: %v",
				escrow.EscrowID,
				escrow.AuctionID,
				err,
			)
			continue
		}

		log.Printf(
			"escrow %s refunded successfully for auction %s",
			escrow.EscrowID,
			escrow.AuctionID,
		)
	}
}

func (s *EscrowService) GetSettledAmount(ctx context.Context) (int64, error) {
	return s.repo.GetSettledAmount(ctx)
}