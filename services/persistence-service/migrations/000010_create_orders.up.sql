CREATE TABLE orders (
    order_id UUID PRIMARY KEY,
    auction_id UUID NOT NULL UNIQUE,
    match_id UUID NOT NULL UNIQUE,
    buyer_id UUID NOT NULL,
    seller_id UUID NOT NULL,
    amount BIGINT NOT NULL CHECK (amount > 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('CONFIRMED', 'SHIPPED', 'DELIVERED', 'COMPLETED', 'CANCELLED')),

    shipping_address TEXT NOT NULL DEFAULT '',
    carrier VARCHAR(100) NOT NULL DEFAULT '',
    tracking_number VARCHAR(100) NOT NULL DEFAULT '',

    shipped_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);