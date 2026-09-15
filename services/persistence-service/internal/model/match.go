package model

import "time"

type Match struct {
	MatchID      string    `db:"match_id"`
	ItemID       string    `db:"item_id"`
	WinningBidID string    `db:"winning_bid_id"`
	MatchedAt    time.Time `db:"matched_at"`
}
