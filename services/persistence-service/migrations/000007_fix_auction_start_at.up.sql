UPDATE auctions
SET start_at = created_at
WHERE start_at IS NULL;

ALTER TABLE auctions
ALTER COLUMN start_at SET NOT NULL;