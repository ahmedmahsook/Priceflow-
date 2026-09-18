ALTER TABLE escrows
DROP COLUMN shipped_at;

ALTER TABLE escrows
DROP CONSTRAINT escrows_status_check;

ALTER TABLE escrows
ADD CONSTRAINT escrows_status_check
CHECK (
    status IN (
        'HELD',
        'DISPUTED',
        'REFUND_PENDING',
        'REFUNDED',
        'SETTLED'
    )
);