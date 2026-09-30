package model

import "time"


type TransactionType string

const (
	TransactionTypeWalletRecharge TransactionType = "WALLET_RECHARGE"
	TransactionTypeBidHold        TransactionType = "BID_HOLD"
	TransactionTypeHoldRelease    TransactionType = "HOLD_RELEASE"
	TransactionTypeEscrowDeduct   TransactionType = "ESCROW_DEDUCT"
	TransactionTypeSellerPayout   TransactionType = "SELLER_PAYOUT"
	TransactionTypePlatformFee    TransactionType = "PLATFORM_FEE"
	TransactionTypeRefund         TransactionType = "REFUND"
)

type WalletTransaction struct {
	ID          string
	UserID      string
	Type        TransactionType
	Amount      int64
	ReferenceID string
	SequenceID  int64
	CreatedAt   time.Time
}
