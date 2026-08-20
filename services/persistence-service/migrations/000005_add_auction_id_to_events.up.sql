ALTER TABLE events
ADD COLUMN auction_id UUID;

CREATE INDEX idx_events_auction_id ON events(auction_id);