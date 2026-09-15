ALTER TABLE wallet_transactions
ADD CONSTRAINT wallet_transactions_amount_positive
CHECK (amount > 0);

CREATE UNIQUE INDEX uq_wallet_transactions_reference_type
ON wallet_transactions(reference_id, type)
WHERE reference_id IS NOT NULL;