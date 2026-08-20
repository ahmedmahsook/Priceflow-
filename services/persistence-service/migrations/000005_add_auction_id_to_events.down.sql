DROP INDEX IF EXISTS idx_events_auction_id;

ALTER TABLE events
DROP COLUMN IF EXISTS auction_id;