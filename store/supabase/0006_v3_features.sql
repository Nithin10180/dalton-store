-- DALTON Store — V3 Additive Features Migration
-- Adds optional cloud tables for named wishlists, notifications, non-cash rewards ledger,
-- saved custom kits/outfits, product Q&A, price/stock alerts, and hero banners.
-- Non-destructive: preserves all existing 31 tables, data, roles, and RLS policies.

CREATE TABLE IF NOT EXISTS public.named_wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  share_slug TEXT UNIQUE,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_named_wishlists_user ON public.named_wishlists(user_id);

CREATE TABLE IF NOT EXISTS public.named_wishlist_items (
  wishlist_id UUID NOT NULL REFERENCES public.named_wishlists(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (wishlist_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL CHECK (category IN ('order', 'payment', 'refund', 'price_drop', 'stock', 'coupon', 'support', 'rewards')),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  href TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.reward_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  points_delta INTEGER NOT NULL CHECK (points_delta <> 0),
  reason TEXT NOT NULL,
  order_ref TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, event_key)
);

CREATE INDEX IF NOT EXISTS idx_reward_ledger_user ON public.reward_ledger(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.saved_custom_kits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  source TEXT NOT NULL CHECK (source IN ('smart_budget', 'outfit', 'gift_finder')),
  budget_paise BIGINT CHECK (budget_paise IS NULL OR budget_paise > 0),
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  question TEXT NOT NULL CHECK (char_length(question) BETWEEN 5 AND 400),
  answer TEXT,
  answered_by UUID REFERENCES auth.users(id),
  answered_at TIMESTAMPTZ,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_product_questions_product ON public.product_questions(product_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.product_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('price_drop', 'restock')),
  target_price_paise BIGINT CHECK (target_price_paise IS NULL OR target_price_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id, kind)
);

CREATE TABLE IF NOT EXISTS public.hero_banners (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  eyebrow TEXT NOT NULL,
  headline TEXT NOT NULL,
  subcopy TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security on every new table
ALTER TABLE public.named_wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.named_wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_custom_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hero_banners ENABLE ROW LEVEL SECURITY;

-- Policies (idempotent DROP IF EXISTS before CREATE)
DROP POLICY IF EXISTS named_wishlists_own ON public.named_wishlists;
CREATE POLICY named_wishlists_own ON public.named_wishlists
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS named_wishlists_shared_read ON public.named_wishlists;
CREATE POLICY named_wishlists_shared_read ON public.named_wishlists
  FOR SELECT USING (is_shared = TRUE AND share_slug IS NOT NULL);

DROP POLICY IF EXISTS named_wishlist_items_own ON public.named_wishlist_items;
CREATE POLICY named_wishlist_items_own ON public.named_wishlist_items
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM public.named_wishlists w
      WHERE w.id = wishlist_id AND (w.user_id = auth.uid() OR (w.is_shared = TRUE AND w.share_slug IS NOT NULL))
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.named_wishlists w
      WHERE w.id = wishlist_id AND w.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS notifications_own ON public.notifications;
CREATE POLICY notifications_own ON public.notifications
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Rewards ledger is server-write / customer-read only so clients cannot mint points
DROP POLICY IF EXISTS reward_ledger_read_own ON public.reward_ledger;
CREATE POLICY reward_ledger_read_own ON public.reward_ledger
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS saved_custom_kits_own ON public.saved_custom_kits;
CREATE POLICY saved_custom_kits_own ON public.saved_custom_kits
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS product_questions_read ON public.product_questions;
CREATE POLICY product_questions_read ON public.product_questions
  FOR SELECT USING (hidden = FALSE OR auth.uid() = user_id OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS product_questions_insert_own ON public.product_questions;
CREATE POLICY product_questions_insert_own ON public.product_questions
  FOR INSERT WITH CHECK (auth.uid() = user_id AND answer IS NULL AND hidden = FALSE);

DROP POLICY IF EXISTS product_questions_admin_manage ON public.product_questions;
CREATE POLICY product_questions_admin_manage ON public.product_questions
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS product_alerts_own ON public.product_alerts;
CREATE POLICY product_alerts_own ON public.product_alerts
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS hero_banners_public_read ON public.hero_banners;
CREATE POLICY hero_banners_public_read ON public.hero_banners
  FOR SELECT USING (active = TRUE OR public.is_admin(auth.uid()));

DROP POLICY IF EXISTS hero_banners_admin_write ON public.hero_banners;
CREATE POLICY hero_banners_admin_write ON public.hero_banners
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
