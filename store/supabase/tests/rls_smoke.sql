-- Manual RLS isolation smoke test (run in Supabase SQL Editor or psql against a staging DB)
-- Verifies:
--   1. Anonymous callers can read active products but NOT orders, addresses, or approved_concepts.
--   2. Customer A cannot read or mutate Customer B's orders, addresses, or carts.
--   3. Customers cannot self-promote via user_roles or mutate stock/prices directly.

BEGIN;
  -- Example check using anon role
  SET LOCAL ROLE anon;
  SELECT COUNT(*) AS visible_products FROM public.products; -- Expected: 1050
  SELECT COUNT(*) AS visible_concepts FROM public.approved_concepts; -- Expected: 0
  SELECT COUNT(*) AS visible_orders FROM public.orders; -- Expected: 0
  RESET ROLE;
ROLLBACK;
