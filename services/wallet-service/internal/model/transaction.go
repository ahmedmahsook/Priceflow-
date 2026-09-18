package model

import "time"

type TransactionType string

const (
	TransactionTypeDeposit TransactionType = "DEPOSIT"
	TransactionTypeHold    TransactionType = "HOLD"
	TransactionTypeRelease TransactionType = "RELEASE"
	TransactionTypeDeduct  TransactionType = "DEDUCT"
	TransactionTypeRefund  TransactionType = "REFUND"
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
