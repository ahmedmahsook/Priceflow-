package model

import "time"

type Escrow struct {
	EscrowID            string
	AuctionID           string
	MatchID             string
	BidID               string
	BuyerID             string
	SellerID            string
	Amount              int64
	Status              string
	CreatedAt           time.Time
	UpdatedAt           time.Time
	ProtectionStartedAt *time.Time
}