CREATE TABLE matches (
    match_id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL,
    winning_bid_id TEXT NOT NULL REFERENCES bids(bid_id),
    matched_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_matches_item_id ON matches(item_id);