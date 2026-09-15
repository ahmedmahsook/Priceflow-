DROP INDEX IF EXISTS uq_wallet_transactions_reference_type;

ALTER TABLE wallet_transactions
DROP CONSTRAINT IF EXISTS wallet_transactions_amount_positive;
