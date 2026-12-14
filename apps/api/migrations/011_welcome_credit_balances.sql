-- 010 was a default-off pilot; do not guess the remaining balance of any
-- historical grant issued before source accounting existed.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM welcome_credit_grants) THEN
    RAISE EXCEPTION 'Welcome credits already issued under migration 010; reconcile historical grants before 011';
  END IF;
END $$;
ALTER TABLE credit_wallets
  ADD COLUMN welcome_balance integer NOT NULL DEFAULT 0,
  ADD COLUMN welcome_reserved integer NOT NULL DEFAULT 0,
  ADD COLUMN welcome_expires_at timestamptz,
  ADD CONSTRAINT welcome_wallet_bounds CHECK (
    welcome_balance >= 0 AND welcome_balance <= balance
    AND welcome_reserved >= 0 AND welcome_reserved <= welcome_balance
    AND welcome_reserved <= reserved
    AND balance - welcome_balance >= reserved - welcome_reserved
    AND (welcome_balance = 0 OR welcome_expires_at IS NOT NULL)
  );
ALTER TABLE credit_reservations
  ADD COLUMN welcome_amount integer NOT NULL DEFAULT 0 CHECK(welcome_amount >= 0 AND welcome_amount <= amount);
