-- ============================================================================
-- Shop Management & POS Web Application — Supabase PostgreSQL Schema
-- Run this entire script in the Supabase SQL Editor in one click.
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid() if not already enabled
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Transactions Header Table
CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  total_amount NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
  online_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (online_total >= 0),
  offline_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (offline_total >= 0),
  total_profit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  customer_given NUMERIC(12, 2) NOT NULL CHECK (customer_given >= 0),
  amount_returned NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_summary TEXT NOT NULL CHECK (payment_summary IN ('Online', 'Offline', 'Mixed')),
  notes TEXT
);

-- 2. Transaction Line Items Table
CREATE TABLE IF NOT EXISTS public.transaction_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  category TEXT NOT NULL CHECK (
    category IN (
      'Recharge',
      'New SIM',
      'Simax',
      'Port SIM Card',
      'Bill',
      'Product',
      'Bank Services'
    )
  ),
  sub_category TEXT,
  operator TEXT,
  old_operator TEXT,
  new_operator TEXT,
  product_name TEXT,
  bank_name TEXT,
  aeps_type TEXT,
  money_transfer_included BOOLEAN,
  atm_card TEXT,
  transfer_type TEXT,
  details_label TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  profit NUMERIC(12, 2) NOT NULL DEFAULT 0,
  payment_mode TEXT NOT NULL CHECK (payment_mode IN ('Online', 'Offline'))
);

-- 3. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_transactions_created_at
  ON public.transactions (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_transaction_items_transaction_id
  ON public.transaction_items (transaction_id);

CREATE INDEX IF NOT EXISTS idx_transaction_items_category
  ON public.transaction_items (category);

-- 4. Table Grants & Row Level Security (RLS)
-- Note: This POS app uses an in-app PIN lock screen (2004) and syncs via the
-- project publishable/anon key across the shop's laptop and Android device.
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.transactions, public.transaction_items TO anon, authenticated;

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transaction_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow full access to transactions" ON public.transactions;
CREATE POLICY "Allow full access to transactions"
  ON public.transactions
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow full access to transaction_items" ON public.transaction_items;
CREATE POLICY "Allow full access to transaction_items"
  ON public.transaction_items
  FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Enable Realtime for Instant Laptop <-> Android Sync
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'transactions'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'transaction_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.transaction_items;
  END IF;
END $$;
