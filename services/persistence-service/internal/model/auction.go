package model

import "time"

type AuctionStatus string

const (
	AuctionStatusScheduled AuctionStatus = "SCHEDULED"
	AuctionStatusOpen      AuctionStatus = "OPEN"
	AuctionStatusClosed    AuctionStatus = "CLOSED"
	AuctionStatusMatched   AuctionStatus = "MATCHED"
	AuctionStatusCancelled AuctionStatus = "CANCELLED"
)

type Auction struct {
	ID            string
	SellerID      string
	Title         string
	Description   string
	ImageURL      string
	StartingPrice int64
	StartAt       time.Time
	ClosesAt      time.Time
	Status        AuctionStatus
	CreatedAt     time.Time
}