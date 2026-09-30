package model

import "time"

type Bid struct {
	ID          string    `db:"bid_id"`
	ItemID      string    `db:"item_id"`
	BidderID    string    `db:"bidder_id"`
	Price       int64     `db:"price"` // stored in paise
	Status      string    `db:"status"`
	SequenceNo  int64     `db:"sequence_no"`
	SubmittedAt time.Time `db:"submitted_at"`
}