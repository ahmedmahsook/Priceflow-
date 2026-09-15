package model

import "time"

type Event struct {
	EventID   string    `db:"event_id"`
	EventType string    `db:"event_type"`
	BidID     string    `db:"bid_id"`
	AuctionID string    `db:"auction_id"`
	Payload   []byte    `db:"payload"`
	CreatedAt time.Time `db:"created_at"`
}
