-- DALTON Store — Real Price-History Snapshot Table (V3.2 Additive Migration)
-- Stores genuinely observed product price points over time (never fake historical dips).

CREATE TABLE IF NOT EXISTS public.price_history (
  id BIGSERIAL PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  price_paise BIGINT NOT NULL CHECK (price_paise > 0),
  mrp_paise BIGINT NOT NULL CHECK (mrp_paise >= price_paise),
  source TEXT NOT NULL DEFAULT 'seed' CHECK (source IN ('seed', 'admin_update', 'scheduled_snapshot')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_price_history_product_time
  ON public.price_history(product_id, recorded_at DESC);

ALTER TABLE public.price_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS price_history_public_read ON public.price_history;
CREATE POLICY price_history_public_read ON public.price_history
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS price_history_admin_write ON public.price_history;
CREATE POLICY price_history_admin_write ON public.price_history
  FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
