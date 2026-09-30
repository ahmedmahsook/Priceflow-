INSERT INTO permissions (name, description)
VALUES
    ('DASHBOARD_VIEW', 'View the admin dashboard'),

    ('USER_VIEW', 'View users'),
    ('USER_MANAGE', 'Manage users'),

    ('AUCTION_VIEW', 'View auctions'),
    ('AUCTION_MANAGE', 'Manage auctions'),
    ('AUCTION_CANCEL', 'Cancel auctions'),

    ('BID_VIEW', 'View bids'),

    ('ORDER_VIEW', 'View orders'),
    ('ORDER_MANAGE', 'Manage orders'),

    ('ESCROW_VIEW', 'View escrow records'),
    ('ESCROW_MANAGE', 'Manage escrow records'),

    ('DISPUTE_VIEW', 'View disputes'),
    ('DISPUTE_MANAGE', 'Manage dispute status'),
    ('DISPUTE_RESOLVE', 'Resolve disputes'),

    ('WALLET_VIEW', 'View wallet information'),
    ('TRANSACTION_VIEW', 'View wallet transactions'),

    ('ROLE_VIEW', 'View roles'),
    ('ROLE_MANAGE', 'Create and manage roles and role permissions'),

    ('PERMISSION_VIEW', 'View built-in permissions')
ON CONFLICT (name) DO NOTHING;