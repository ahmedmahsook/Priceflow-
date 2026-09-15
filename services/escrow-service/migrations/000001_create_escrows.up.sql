CREATE TABLE escrows (
    escrow_id UUID PRIMARY KEY,
    auction_id UUID NOT NULL UNIQUE,
    match_id UUID NOT NULL UNIQUE,
    bid_id UUID NOT NULL,
    buyer_id UUID NOT NULL,
    seller_id UUID NOT NULL,
    amount BIGINT NOT NULL CHECK (amount > 0),
    status VARCHAR(20) NOT NULL
        CHECK (status IN ('HELD', 'DISPUTED', 'REFUNDED', 'SETTLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);