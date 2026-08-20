package model

import "time"

type AuctionStatus string

const (
	AuctionStatusOpen   AuctionStatus = "OPEN"
	AuctionStatusClosed AuctionStatus = "CLOSED"
	AuctionStatusMatched AuctionStatus = "MATCHED"
)

type Auction struct {
	ID        string
	ClosesAt  time.Time
	Status    AuctionStatus
	CreatedAt time.Time
}