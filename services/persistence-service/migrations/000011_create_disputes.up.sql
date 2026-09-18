CREATE TABLE disputes (
    dispute_id UUID PRIMARY KEY,
    order_id UUID NOT NULL,
    auction_id UUID NOT NULL,
    buyer_id UUID NOT NULL,
    seller_id UUID NOT NULL,

    reason TEXT NOT NULL,
    description TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'OPEN'
        CHECK (
            status IN (
                'OPEN',
                'UNDER_REVIEW',
                'RESOLVED_REFUND',
                'RESOLVED_SELLER',
                'CANCELLED'
            )
        ),

    resolution TEXT,

    resolved_by UUID,
    resolved_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT disputes_order_unique UNIQUE (order_id)
);

CREATE INDEX idx_disputes_status
    ON disputes(status);

CREATE INDEX idx_disputes_buyer_id
    ON disputes(buyer_id);

CREATE INDEX idx_disputes_seller_id
    ON disputes(seller_id);