ALTER TABLE escrows
DROP CONSTRAINT escrows_status_check;

ALTER TABLE escrows
ADD CONSTRAINT escrows_status_check
CHECK (
    status IN (
        'HELD',
        'SHIPPED',
        'DISPUTED',
        'REFUND_PENDING',
        'SETTLEMENT_PENDING',
        'REFUNDED',
        'SETTLED'
    )
);