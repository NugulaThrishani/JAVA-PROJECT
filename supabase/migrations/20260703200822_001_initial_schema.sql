/*
# Duplicate Transaction Detection Schema

1. New Tables
- `transactions`: Core transaction records with payer/payee/amount/currency
  - id: UUID primary key
  - payer_id: VARCHAR(64) - who is sending money
  - payee_id: VARCHAR(64) - who is receiving money
  - amount: NUMERIC(19,2) - transaction amount (2 decimal places)
  - currency: CHAR(3) - ISO currency code
  - idempotency_ref: VARCHAR(128) - optional client-supplied idempotency key
  - status: VARCHAR(20) - POSTED | SUPPRESSED | FLAGGED
  - user_id: UUID - owner of the transaction (authenticated user)
  - created_at: TIMESTAMPTZ

- `duplicate_records`: Tracks detected duplicates for manual review
  - id: UUID primary key
  - original_txn_id: UUID - reference to the first transaction
  - duplicate_txn_id: UUID - reference to the duplicate attempt
  - match_tier: VARCHAR(20) - EXACT | PROBABLE
  - matched_fields: TEXT[] - which fields matched
  - time_delta_ms: BIGINT - time between original and duplicate
  - resolution: VARCHAR(20) - PENDING | APPROVED | REJECTED
  - resolved_by: VARCHAR(64) - user who resolved
  - resolved_at: TIMESTAMPTZ
  - detected_at: TIMESTAMPTZ

- `system_config`: Application configuration settings
  - key: VARCHAR(64) primary key
  - value: TEXT
  - updated_at: TIMESTAMPTZ
  - updated_by: UUID

- `sliding_window_state`: Persistent sliding window for duplicate detection
  - id: UUID primary key
  - transaction_key: TEXT - serialized TransactionKey
  - user_id: UUID - owner of the window entry
  - created_at: TIMESTAMPTZ
  - expires_at: TIMESTAMPTZ

2. Indexes for performance optimization

3. Security - RLS enabled with owner-scoped policies
*/

-- Transactions table
CREATE TABLE IF NOT EXISTS transactions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    payer_id VARCHAR(64) NOT NULL,
    payee_id VARCHAR(64) NOT NULL,
    amount NUMERIC(19,2) NOT NULL,
    currency CHAR(3) NOT NULL DEFAULT 'USD',
    idempotency_ref VARCHAR(128),
    status VARCHAR(20) NOT NULL DEFAULT 'POSTED',
    user_id uuid NOT NULL DEFAULT auth.uid(),
    created_at timestamptz NOT NULL DEFAULT now()
);

-- Duplicate records table
CREATE TABLE IF NOT EXISTS duplicate_records (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    original_txn_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    duplicate_txn_id uuid REFERENCES transactions(id) ON DELETE SET NULL,
    match_tier VARCHAR(20) NOT NULL,
    matched_fields TEXT[] NOT NULL,
    time_delta_ms BIGINT NOT NULL,
    resolution VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    resolved_by VARCHAR(64),
    resolved_at timestamptz,
    detected_at timestamptz NOT NULL DEFAULT now(),
    user_id uuid NOT NULL DEFAULT auth.uid()
);

-- System configuration table
CREATE TABLE IF NOT EXISTS system_config (
    key VARCHAR(64) PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now(),
    updated_by uuid
);

-- Sliding window state table
CREATE TABLE IF NOT EXISTS sliding_window_state (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_key TEXT NOT NULL,
    user_id uuid NOT NULL DEFAULT auth.uid(),
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_txn_window ON transactions (payer_id, payee_id, amount, created_at);
CREATE INDEX IF NOT EXISTS idx_txn_user ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_txn_status ON transactions (status);
CREATE INDEX IF NOT EXISTS idx_duplicate_original ON duplicate_records (original_txn_id);
CREATE INDEX IF NOT EXISTS idx_duplicate_user ON duplicate_records (user_id);
CREATE INDEX IF NOT EXISTS idx_window_expires ON sliding_window_state (expires_at);
CREATE INDEX IF NOT EXISTS idx_window_key_user ON sliding_window_state (transaction_key, user_id);

-- Enable RLS
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE duplicate_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE sliding_window_state ENABLE ROW LEVEL SECURITY;

-- Transactions policies
DROP POLICY IF EXISTS "select_own_transactions" ON transactions;
CREATE POLICY "select_own_transactions" ON transactions FOR SELECT
    TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_transactions" ON transactions;
CREATE POLICY "insert_own_transactions" ON transactions FOR INSERT
    TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_transactions" ON transactions;
CREATE POLICY "update_own_transactions" ON transactions FOR UPDATE
    TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_transactions" ON transactions;
CREATE POLICY "delete_own_transactions" ON transactions FOR DELETE
    TO authenticated USING (auth.uid() = user_id);

-- Duplicate records policies
DROP POLICY IF EXISTS "select_own_duplicates" ON duplicate_records;
CREATE POLICY "select_own_duplicates" ON duplicate_records FOR SELECT
    TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_duplicates" ON duplicate_records;
CREATE POLICY "insert_own_duplicates" ON duplicate_records FOR INSERT
    TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "update_own_duplicates" ON duplicate_records;
CREATE POLICY "update_own_duplicates" ON duplicate_records FOR UPDATE
    TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- System config policies (admin only)
DROP POLICY IF EXISTS "admin_read_config" ON system_config;
CREATE POLICY "admin_read_config" ON system_config FOR SELECT
    TO authenticated USING (
        EXISTS (
            SELECT 1 FROM auth.users 
            WHERE auth.users.id = auth.uid() 
            AND auth.users.raw_app_meta_data->>'role' = 'ADMIN'
        )
    );

DROP POLICY IF EXISTS "admin_write_config" ON system_config;
CREATE POLICY "admin_write_config" ON system_config FOR ALL
    TO authenticated USING (
        EXISTS (
            SELECT 1 FROM auth.users 
            WHERE auth.users.id = auth.uid() 
            AND auth.users.raw_app_meta_data->>'role' = 'ADMIN'
        )
    );

-- Sliding window policies
DROP POLICY IF EXISTS "select_own_window" ON sliding_window_state;
CREATE POLICY "select_own_window" ON sliding_window_state FOR SELECT
    TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_window" ON sliding_window_state;
CREATE POLICY "insert_own_window" ON sliding_window_state FOR INSERT
    TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_window" ON sliding_window_state;
CREATE POLICY "delete_own_window" ON sliding_window_state FOR DELETE
    TO authenticated USING (auth.uid() = user_id);

-- Insert default config values
INSERT INTO system_config (key, value) VALUES
    ('window_duration_seconds', '300'),
    ('identity_fields', 'payer_id,payee_id,amount,currency'),
    ('amount_tolerance', '0.00')
ON CONFLICT (key) DO NOTHING;

-- Function to check for probable duplicates
CREATE OR REPLACE FUNCTION check_probable_duplicate(
    p_payer_id VARCHAR(64),
    p_payee_id VARCHAR(64),
    p_amount NUMERIC(19,2),
    p_currency CHAR(3),
    p_window_seconds INTEGER,
    p_current_user_id uuid
) RETURNS TABLE (
    original_id uuid,
    original_idempotency_ref VARCHAR(128),
    original_created_at timestamptz
) AS $$
BEGIN
    RETURN QUERY
    SELECT t.id, t.idempotency_ref, t.created_at
    FROM transactions t
    WHERE t.user_id = p_current_user_id
      AND t.payer_id = p_payer_id
      AND t.payee_id = p_payee_id
      AND t.amount = p_amount
      AND t.currency = p_currency
      AND t.created_at > now() - (p_window_seconds || ' seconds')::interval
    ORDER BY t.created_at DESC
    LIMIT 1;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;