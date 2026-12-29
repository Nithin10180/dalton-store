-- DALTON Store — Initial Postgres Schema & Row-Level Security
-- Target: Supabase Postgres 15+ (UTC timestamps, integer paise amounts, strict constraints)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Catalogue & Attribution
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  key TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  cover_product_id TEXT NOT NULL,
  approved_scope JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY CHECK (id ~ '^DLT-[0-9]{3,}$'),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL UNIQUE,
  department_key TEXT NOT NULL REFERENCES public.departments(key),
  subcategory TEXT NOT NULL,
  product_type TEXT NOT NULL,
  brand TEXT NOT NULL,
  audience TEXT NOT NULL,
  collection TEXT,
  character_tag TEXT,
  price_paise BIGINT NOT NULL CHECK (price_paise > 0),
  mrp_paise BIGINT NOT NULL CHECK (mrp_paise >= price_paise),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  image_path TEXT NOT NULL UNIQUE CHECK (image_path LIKE '/products/%.webp'),
  image_alt TEXT NOT NULL,
  width_px INTEGER NOT NULL CHECK (width_px > 0),
  height_px INTEGER NOT NULL CHECK (height_px > 0),
  option_name TEXT,
  keywords TEXT NOT NULL DEFAULT '',
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  demo_only BOOLEAN NOT NULL DEFAULT TRUE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_dept_sub ON public.products(department_key, subcategory) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_products_audience ON public.products(audience) WHERE active = TRUE;
CREATE INDEX IF NOT EXISTS idx_products_collection ON public.products(collection) WHERE active = TRUE AND collection IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_products_price ON public.products(price_paise) WHERE active = TRUE;

CREATE TABLE IF NOT EXISTS public.product_variants (
  sku TEXT PRIMARY KEY,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  stock_on_hand INTEGER NOT NULL CHECK (stock_on_hand >= 0),
  stock_reserved INTEGER NOT NULL DEFAULT 0 CHECK (stock_reserved >= 0 AND stock_reserved <= stock_on_hand),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_variants_product ON public.product_variants(product_id);

CREATE TABLE IF NOT EXISTS public.photo_sources (
  product_id TEXT PRIMARY KEY REFERENCES public.products(id) ON DELETE RESTRICT,
  image_path TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  source_url TEXT NOT NULL,
  download_url TEXT,
  provider_terms_url TEXT NOT NULL,
  author TEXT NOT NULL,
  sha256 TEXT NOT NULL UNIQUE CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  original_sha256 TEXT,
  bytes_size INTEGER NOT NULL CHECK (bytes_size > 0),
  width_px INTEGER NOT NULL CHECK (width_px > 0),
  height_px INTEGER NOT NULL CHECK (height_px > 0),
  changes TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.approved_concepts (
  id TEXT PRIMARY KEY CHECK (id ~ '^DLT-[0-9]{3,}$'),
  name TEXT NOT NULL,
  department_key TEXT NOT NULL,
  product_type TEXT NOT NULL,
  audience TEXT NOT NULL,
  phase TEXT NOT NULL,
  selection_notes TEXT,
  collection TEXT,
  character_tag TEXT,
  candidate_brand TEXT,
  linked_product_id TEXT REFERENCES public.products(id),
  publish BOOLEAN NOT NULL DEFAULT FALSE CHECK (publish = FALSE OR linked_product_id IS NOT NULL),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 2. Accounts, Protected Roles & Addresses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  phone TEXT CHECK (phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'),
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE CHECK (phone_verified = FALSE),
  discreet_display BOOLEAN NOT NULL DEFAULT FALSE,
  large_text BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  size_unit TEXT NOT NULL DEFAULT 'cm' CHECK (size_unit IN ('cm', 'in')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Roles live in a separate protected table; customers cannot self-promote via profile metadata.
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  granted_by UUID REFERENCES auth.users(id)
);

-- Default every newly registered auth user to 'customer' (never admin)
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', NEW.raw_user_meta_data->>'full_name'))
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'customer')
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

CREATE OR REPLACE FUNCTION public.is_admin(uid UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = 'admin'
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

CREATE TABLE IF NOT EXISTS public.addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (label IN ('Home', 'Work', 'Other')),
  recipient TEXT NOT NULL,
  phone TEXT NOT NULL CHECK (phone ~ '^[6-9][0-9]{9}$'),
  line1 TEXT NOT NULL,
  line2 TEXT,
  locality TEXT NOT NULL,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pin_code TEXT NOT NULL CHECK (pin_code ~ '^[1-9][0-9]{5}$'),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_addresses_user ON public.addresses(user_id);

CREATE TABLE IF NOT EXISTS public.serviceable_pincodes (
  pin_code TEXT PRIMARY KEY CHECK (pin_code ~ '^[1-9][0-9]{5}$'),
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  cod_eligible BOOLEAN NOT NULL DEFAULT TRUE,
  eta_days_min INTEGER NOT NULL CHECK (eta_days_min >= 1),
  eta_days_max INTEGER NOT NULL CHECK (eta_days_max >= eta_days_min),
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.saved_items (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

-- ---------------------------------------------------------------------------
-- 3. Baskets & Checkout Quotes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  coupon_code TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.cart_lines (
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  sku TEXT NOT NULL REFERENCES public.product_variants(sku) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (cart_id, sku)
);

CREATE TABLE IF NOT EXISTS public.saved_for_later (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sku TEXT NOT NULL REFERENCES public.product_variants(sku) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, sku)
);

CREATE TABLE IF NOT EXISTS public.checkout_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fingerprint TEXT NOT NULL,
  intent TEXT NOT NULL CHECK (intent IN ('cart', 'buy_now')),
  mode TEXT NOT NULL CHECK (mode IN ('demo', 'razorpay_test')),
  lines_snapshot JSONB NOT NULL,
  address_snapshot JSONB NOT NULL,
  coupon_code TEXT,
  mrp_paise BIGINT NOT NULL CHECK (mrp_paise >= 0),
  subtotal_paise BIGINT NOT NULL CHECK (subtotal_paise > 0),
  discount_paise BIGINT NOT NULL CHECK (discount_paise >= 0 AND discount_paise <= subtotal_paise),
  shipping_paise BIGINT NOT NULL CHECK (shipping_paise >= 0),
  total_paise BIGINT NOT NULL CHECK (total_paise = subtotal_paise - discount_paise + shipping_paise AND total_paise > 0),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 4. Coupons & Inventory Movements
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.coupons (
  code TEXT PRIMARY KEY CHECK (code = UPPER(code)),
  description TEXT NOT NULL,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'flat')),
  percent_off INTEGER CHECK (percent_off IS NULL OR percent_off BETWEEN 1 AND 100),
  flat_paise BIGINT CHECK (flat_paise IS NULL OR flat_paise > 0),
  max_discount_paise BIGINT NOT NULL CHECK (max_discount_paise > 0),
  min_subtotal_paise BIGINT NOT NULL CHECK (min_subtotal_paise >= 0),
  scoped_department TEXT REFERENCES public.departments(key),
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  per_user_limit INTEGER CHECK (per_user_limit IS NULL OR per_user_limit > 0),
  global_limit INTEGER CHECK (global_limit IS NULL OR global_limit > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku TEXT NOT NULL REFERENCES public.product_variants(sku),
  order_id UUID,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('reserve', 'consume', 'release', 'restock', 'admin_adjust')),
  quantity_delta INTEGER NOT NULL,
  reason TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inv_movements_sku ON public.inventory_movements(sku, created_at DESC);

-- ---------------------------------------------------------------------------
-- 5. Orders, Payments, Idempotency & Webhooks
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES auth.users(id),
  mode TEXT NOT NULL CHECK (mode IN ('demo', 'razorpay_test')),
  is_simulated BOOLEAN NOT NULL DEFAULT TRUE,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('razorpay', 'cod', 'upi', 'credit_card', 'debit_card', 'netbanking', 'wallet')),
  fulfilment_state TEXT NOT NULL CHECK (fulfilment_state IN ('pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled')),
  payment_state TEXT NOT NULL CHECK (payment_state IN ('unpaid', 'pending', 'authorized', 'captured', 'simulated_paid', 'failed', 'cod_due', 'cod_collected', 'refund_initiated', 'refunded')),
  currency TEXT NOT NULL DEFAULT 'INR' CHECK (currency = 'INR'),
  mrp_paise BIGINT NOT NULL CHECK (mrp_paise >= 0),
  subtotal_paise BIGINT NOT NULL CHECK (subtotal_paise > 0),
  discount_paise BIGINT NOT NULL DEFAULT 0 CHECK (discount_paise >= 0 AND discount_paise <= subtotal_paise),
  shipping_paise BIGINT NOT NULL DEFAULT 0 CHECK (shipping_paise >= 0),
  total_paise BIGINT NOT NULL CHECK (total_paise = subtotal_paise - discount_paise + shipping_paise AND total_paise > 0),
  captured_paise BIGINT NOT NULL DEFAULT 0 CHECK (captured_paise >= 0 AND captured_paise <= total_paise),
  refunded_paise BIGINT NOT NULL DEFAULT 0 CHECK (refunded_paise >= 0 AND refunded_paise <= captured_paise),
  coupon_code TEXT REFERENCES public.coupons(code),
  address_snapshot JSONB NOT NULL,
  eta_text TEXT NOT NULL,
  provider_order_id TEXT UNIQUE,
  provider_order_claim_at TIMESTAMPTZ,
  provider_payment_id TEXT UNIQUE,
  reservation_expires_at TIMESTAMPTZ,
  reservation_released_at TIMESTAMPTZ,
  reservation_consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_user_created ON public.orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_pending_exp ON public.orders(reservation_expires_at) WHERE reservation_consumed_at IS NULL AND reservation_released_at IS NULL;

CREATE TABLE IF NOT EXISTS public.order_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id),
  sku TEXT NOT NULL REFERENCES public.product_variants(sku),
  title_snapshot TEXT NOT NULL,
  variant_label_snapshot TEXT NOT NULL,
  department_snapshot TEXT NOT NULL,
  image_path_snapshot TEXT NOT NULL,
  unit_price_paise BIGINT NOT NULL CHECK (unit_price_paise > 0),
  unit_mrp_paise BIGINT NOT NULL CHECK (unit_mrp_paise >= unit_price_paise),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 10),
  line_total_paise BIGINT NOT NULL CHECK (line_total_paise = unit_price_paise * quantity)
);

CREATE INDEX IF NOT EXISTS idx_order_lines_order ON public.order_lines(order_id);

CREATE TABLE IF NOT EXISTS public.order_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  message TEXT NOT NULL,
  actor_id UUID REFERENCES auth.users(id),
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_id, created_at);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_code TEXT NOT NULL REFERENCES public.coupons(code),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('held', 'consumed', 'released')),
  discount_paise BIGINT NOT NULL CHECK (discount_paise > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coupon_redemptions_code_user ON public.coupon_redemptions(coupon_code, user_id) WHERE status IN ('held', 'consumed');

CREATE TABLE IF NOT EXISTS public.idempotency_keys (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  key_value TEXT NOT NULL,
  request_fingerprint TEXT NOT NULL,
  order_id UUID REFERENCES public.orders(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, key_value)
);

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider_order_id TEXT,
  provider_payment_id TEXT,
  status TEXT NOT NULL,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  error_category TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  provider_order_id TEXT,
  provider_payment_id TEXT,
  processed_at TIMESTAMPTZ,
  outcome TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reconciliation_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id),
  provider_payment_id TEXT,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id),
  provider_refund_id TEXT UNIQUE,
  amount_paise BIGINT NOT NULL CHECK (amount_paise > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('initiated', 'completed', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------------
-- 6. Returns, Support, Verified Reviews & Admin Audit Log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  sku TEXT NOT NULL REFERENCES public.product_variants(sku),
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('requested', 'approved', 'rejected', 'refund_initiated', 'refund_completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  order_id UUID REFERENCES public.orders(id),
  subject TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_review', 'resolved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  case_id UUID NOT NULL REFERENCES public.support_cases(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES auth.users(id),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  order_id UUID NOT NULL REFERENCES public.orders(id),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'published' CHECK (moderation_status IN ('published', 'hidden')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES auth.users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL CHECK (request_count >= 0)
);

-- ---------------------------------------------------------------------------
-- 7. Row-Level Security (RLS)
-- ---------------------------------------------------------------------------
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.photo_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.approved_concepts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.serviceable_pincodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_for_later ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkout_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Public read-only catalogue policies
CREATE POLICY dept_public_read ON public.departments FOR SELECT USING (TRUE);
CREATE POLICY products_public_read ON public.products FOR SELECT USING (active = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY variants_public_read ON public.product_variants FOR SELECT USING (active = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY photo_sources_public_read ON public.photo_sources FOR SELECT USING (TRUE);
CREATE POLICY pincodes_public_read ON public.serviceable_pincodes FOR SELECT USING (active = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY coupons_public_read ON public.coupons FOR SELECT USING (active = TRUE OR public.is_admin(auth.uid()));
CREATE POLICY reviews_public_read ON public.reviews FOR SELECT USING (moderation_status = 'published' OR user_id = auth.uid() OR public.is_admin(auth.uid()));

-- Admin-only read for sourcing queue and operational tables
CREATE POLICY concepts_admin_only ON public.approved_concepts FOR ALL USING (public.is_admin(auth.uid())) WITH CHECK (public.is_admin(auth.uid()));
CREATE POLICY inv_movements_admin_only ON public.inventory_movements FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY audit_admin_only ON public.admin_audit_log FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY reconciliation_admin_only ON public.reconciliation_cases FOR SELECT USING (public.is_admin(auth.uid()));
CREATE POLICY webhooks_admin_only ON public.webhook_events FOR SELECT USING (public.is_admin(auth.uid()));

-- User-scoped tables
CREATE POLICY profiles_owner_read ON public.profiles FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY profiles_owner_upsert ON public.profiles FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY profiles_owner_update ON public.profiles FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY roles_owner_read ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY addresses_owner_all ON public.addresses FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY saved_owner_all ON public.saved_items FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY carts_owner_all ON public.carts FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY cart_lines_owner_all ON public.cart_lines FOR ALL
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));
CREATE POLICY sfl_owner_all ON public.saved_for_later FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY quotes_owner_read ON public.checkout_quotes FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- Orders: strictly read-only to customers (writes happen exclusively via server-side RPCs)
CREATE POLICY orders_owner_read ON public.orders FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY order_lines_owner_read ON public.order_lines FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin(auth.uid()))));
CREATE POLICY order_events_owner_read ON public.order_events FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin(auth.uid()))));
CREATE POLICY payment_attempts_owner_read ON public.payment_attempts FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin(auth.uid()))));
CREATE POLICY refunds_owner_read ON public.refunds FOR SELECT USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = order_id AND (o.user_id = auth.uid() OR public.is_admin(auth.uid()))));
CREATE POLICY redemptions_owner_read ON public.coupon_redemptions FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- Returns & support cases
CREATE POLICY returns_owner_read ON public.returns FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY returns_owner_insert ON public.returns FOR INSERT WITH CHECK (
  user_id = auth.uid() AND status = 'requested' AND EXISTS (
    SELECT 1 FROM public.orders o WHERE o.id = returns.order_id AND o.user_id = auth.uid() AND o.fulfilment_state = 'delivered'
  )
);
CREATE POLICY support_cases_owner_all ON public.support_cases FOR SELECT USING (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY support_cases_owner_insert ON public.support_cases FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY support_messages_owner_read ON public.support_messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.support_cases sc WHERE sc.id = support_messages.case_id AND (sc.user_id = auth.uid() OR public.is_admin(auth.uid())))
);
CREATE POLICY support_messages_owner_insert ON public.support_messages FOR INSERT WITH CHECK (
  author_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.support_cases sc WHERE sc.id = support_messages.case_id AND (sc.user_id = auth.uid() OR public.is_admin(auth.uid()))
  )
);

-- Verified review creation requires owning a delivered order containing the product
CREATE POLICY reviews_verified_insert ON public.reviews FOR INSERT WITH CHECK (
  user_id = auth.uid() AND moderation_status = 'published' AND EXISTS (
    SELECT 1 FROM public.orders o
    JOIN public.order_lines ol ON ol.order_id = o.id
    WHERE o.id = reviews.order_id AND o.user_id = auth.uid() AND o.fulfilment_state = 'delivered' AND ol.product_id = reviews.product_id
  )
);
CREATE POLICY reviews_owner_update ON public.reviews FOR UPDATE USING (user_id = auth.uid() OR public.is_admin(auth.uid())) WITH CHECK (user_id = auth.uid() OR public.is_admin(auth.uid()));
CREATE POLICY reviews_owner_delete ON public.reviews FOR DELETE USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------------
-- 8. Explicit least-privilege table grants (disable broad automatic exposure)
-- ---------------------------------------------------------------------------
REVOKE ALL ON public.webhook_events, public.idempotency_keys, public.rate_limits, public.admin_audit_log, public.reconciliation_cases, public.inventory_movements, public.approved_concepts FROM anon;
REVOKE INSERT, UPDATE, DELETE ON public.user_roles, public.orders, public.order_lines, public.order_events, public.payment_attempts, public.refunds, public.coupon_redemptions, public.departments, public.products, public.product_variants, public.photo_sources, public.coupons, public.serviceable_pincodes FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.webhook_events, public.idempotency_keys, public.rate_limits, public.admin_audit_log, public.reconciliation_cases, public.inventory_movements FROM authenticated;
