ALTER TABLE wallet_transactions
ADD COLUMN sequence_id BIGSERIAL UNIQUE;