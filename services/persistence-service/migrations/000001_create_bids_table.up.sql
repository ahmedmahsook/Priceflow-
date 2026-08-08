CREATE TABLE bids (
    bid_id TEXT PRIMARY KEY,
    bidder_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    price BIGINT NOT NULL,
    status TEXT NOT NULL,
    submitted_at TIMESTAMPTZ NOT NULL,
    sequence_no BIGINT NOT NULL
);

CREATE INDEX idx_bids_item_id ON bids (item_id);
CREATE INDEX idx_bids_status ON bids (status);