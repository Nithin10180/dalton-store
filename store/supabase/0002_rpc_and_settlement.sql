-- DALTON Store — Transactional Order, Stock Reservation, Settlement & Rate Limiting RPCs
-- Privileged SECURITY DEFINER functions revoke PUBLIC/anon/authenticated execute privileges
-- and fix search_path = public, pg_temp.

-- 1. Atomic stock + coupon reservation and order creation
CREATE OR REPLACE FUNCTION public.create_checkout_order(
  p_user_id UUID,
  p_idempotency_key TEXT,
  p_request_fingerprint TEXT,
  p_mode TEXT,
  p_payment_method TEXT,
  p_items JSONB, -- [{ "sku": "DLT-032-03", "quantity": 2 }]
  p_address_snapshot JSONB,
  p_eta_text TEXT,
  p_coupon_code TEXT DEFAULT NULL,
  p_hold_minutes INTEGER DEFAULT 15
)
RETURNS TABLE(order_id UUID, order_ref TEXT, total_paise BIGINT, replayed BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing public.idempotency_keys%ROWTYPE;
  v_order_id UUID;
  v_order_ref TEXT;
  v_subtotal BIGINT := 0;
  v_mrp BIGINT := 0;
  v_sports BIGINT := 0;
  v_computers BIGINT := 0;
  v_discount BIGINT := 0;
  v_shipping BIGINT := 0;
  v_total BIGINT := 0;
  v_coupon public.coupons%ROWTYPE;
  v_norm_coupon TEXT := NULLIF(UPPER(TRIM(COALESCE(p_coupon_code, ''))), '');
  v_user_uses INTEGER;
  v_global_uses INTEGER;
  v_item RECORD;
  v_var RECORD;
  v_prod RECORD;
  v_is_cod BOOLEAN := (p_payment_method = 'cod');
BEGIN
  IF p_mode NOT IN ('demo', 'razorpay_test') THEN
    RAISE EXCEPTION 'Invalid payment mode';
  END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Cannot checkout an empty basket';
  END IF;

  -- Check idempotency key first (locked per user + key)
  SELECT * INTO v_existing
  FROM public.idempotency_keys
  WHERE user_id = p_user_id AND key_value = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.request_fingerprint <> p_request_fingerprint THEN
      RAISE EXCEPTION 'IDEMPOTENCY_CONFLICT';
    END IF;
    RETURN QUERY
    SELECT o.id, o.order_ref, o.total_paise, TRUE
    FROM public.orders o
    WHERE o.id = v_existing.order_id;
    RETURN;
  END IF;

  INSERT INTO public.idempotency_keys (user_id, key_value, request_fingerprint)
  VALUES (p_user_id, p_idempotency_key, p_request_fingerprint);

  -- Lock variants in sorted SKU order to prevent deadlocks and overselling
  FOR v_item IN
    SELECT value->>'sku' AS sku, (value->>'quantity')::INTEGER AS qty
    FROM jsonb_array_elements(p_items)
    ORDER BY value->>'sku'
  LOOP
    IF v_item.qty IS NULL OR v_item.qty < 1 OR v_item.qty > 10 THEN
      RAISE EXCEPTION 'INVALID_QUANTITY:%', v_item.sku;
    END IF;

    SELECT * INTO v_var
    FROM public.product_variants
    WHERE sku = v_item.sku AND active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'SKU_NOT_FOUND:%', v_item.sku;
    END IF;

    IF (v_var.stock_on_hand - v_var.stock_reserved) < v_item.qty THEN
      RAISE EXCEPTION 'INSUFFICIENT_STOCK:%', v_item.sku;
    END IF;

    SELECT * INTO v_prod
    FROM public.products
    WHERE id = v_var.product_id AND active = TRUE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'PRODUCT_UNAVAILABLE:%', v_var.product_id;
    END IF;

    v_subtotal := v_subtotal + (v_prod.price_paise * v_item.qty);
    v_mrp := v_mrp + (v_prod.mrp_paise * v_item.qty);
    IF v_prod.department_key = 'Sports' THEN
      v_sports := v_sports + (v_prod.price_paise * v_item.qty);
    END IF;
    IF v_prod.department_key = 'Computers' THEN
      v_computers := v_computers + (v_prod.price_paise * v_item.qty);
    END IF;
  END LOOP;

  -- Lock and validate coupon if provided
  IF v_norm_coupon IS NOT NULL THEN
    SELECT * INTO v_coupon
    FROM public.coupons
    WHERE code = v_norm_coupon AND active = TRUE
      AND (starts_at IS NULL OR starts_at <= NOW())
      AND (ends_at IS NULL OR ends_at >= NOW())
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'COUPON_INVALID';
    END IF;

    SELECT COUNT(*) INTO v_user_uses
    FROM public.coupon_redemptions
    WHERE coupon_code = v_norm_coupon AND user_id = p_user_id AND status IN ('held', 'consumed');

    IF v_coupon.per_user_limit IS NOT NULL AND v_user_uses >= v_coupon.per_user_limit THEN
      RAISE EXCEPTION 'COUPON_USER_LIMIT';
    END IF;

    SELECT COUNT(*) INTO v_global_uses
    FROM public.coupon_redemptions
    WHERE coupon_code = v_norm_coupon AND status IN ('held', 'consumed');

    IF v_coupon.global_limit IS NOT NULL AND v_global_uses >= v_coupon.global_limit THEN
      RAISE EXCEPTION 'COUPON_GLOBAL_LIMIT';
    END IF;

    IF v_norm_coupon = 'DALTON10' AND v_subtotal >= 99900 THEN
      v_discount := LEAST(FLOOR(v_subtotal::NUMERIC / 10)::BIGINT, 30000);
    ELSIF v_norm_coupon = 'PLAY150' AND v_sports >= 149900 THEN
      v_discount := 15000;
    ELSIF v_norm_coupon = 'WORK500' AND v_computers >= 999900 THEN
      v_discount := 50000;
    ELSE
      RAISE EXCEPTION 'COUPON_INELIGIBLE';
    END IF;
  END IF;

  -- Standard delivery threshold checked BEFORE coupons
  IF v_subtotal > 0 AND v_subtotal < 49900 THEN
    v_shipping := 4900;
  END IF;

  v_total := v_subtotal - v_discount + v_shipping;
  IF v_total <= 0 THEN
    RAISE EXCEPTION 'INVALID_TOTAL';
  END IF;

  v_order_ref := 'DLT-' || UPPER(SUBSTR(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 8));

  INSERT INTO public.orders (
    order_ref, user_id, mode, is_simulated, payment_method, fulfilment_state, payment_state,
    mrp_paise, subtotal_paise, discount_paise, shipping_paise, total_paise,
    coupon_code, address_snapshot, eta_text, reservation_expires_at,
    reservation_consumed_at
  ) VALUES (
    v_order_ref,
    p_user_id,
    p_mode,
    (p_mode = 'demo'),
    p_payment_method,
    CASE WHEN v_is_cod OR p_mode = 'demo' THEN 'confirmed' ELSE 'pending' END,
    CASE WHEN v_is_cod THEN 'cod_due' WHEN p_mode = 'demo' THEN 'simulated_paid' ELSE 'pending' END,
    v_mrp, v_subtotal, v_discount, v_shipping, v_total,
    CASE WHEN v_discount > 0 THEN v_norm_coupon ELSE NULL END,
    p_address_snapshot,
    p_eta_text,
    CASE WHEN v_is_cod OR p_mode = 'demo' THEN NULL ELSE NOW() + make_interval(mins => p_hold_minutes) END,
    CASE WHEN v_is_cod OR p_mode = 'demo' THEN NOW() ELSE NULL END
  )
  RETURNING id INTO v_order_id;

  -- Insert immutable lines and adjust stock
  FOR v_item IN
    SELECT value->>'sku' AS sku, (value->>'quantity')::INTEGER AS qty
    FROM jsonb_array_elements(p_items)
    ORDER BY value->>'sku'
  LOOP
    SELECT * INTO v_var FROM public.product_variants WHERE sku = v_item.sku;
    SELECT * INTO v_prod FROM public.products WHERE id = v_var.product_id;

    INSERT INTO public.order_lines (
      order_id, product_id, sku, title_snapshot, variant_label_snapshot,
      department_snapshot, image_path_snapshot, unit_price_paise, unit_mrp_paise,
      quantity, line_total_paise
    ) VALUES (
      v_order_id, v_prod.id, v_var.sku, v_prod.title, v_var.label,
      v_prod.department_key, v_prod.image_path, v_prod.price_paise, v_prod.mrp_paise,
      v_item.qty, v_prod.price_paise * v_item.qty
    );

    IF v_is_cod OR p_mode = 'demo' THEN
      UPDATE public.product_variants
      SET stock_on_hand = stock_on_hand - v_item.qty, updated_at = NOW()
      WHERE sku = v_item.sku;

      INSERT INTO public.inventory_movements (sku, order_id, movement_type, quantity_delta, reason)
      VALUES (
        v_item.sku,
        v_order_id,
        'consume',
        -v_item.qty,
        CASE WHEN v_is_cod THEN 'COD order placed' ELSE 'Simulated demo order placed' END
      );
    ELSE
      UPDATE public.product_variants
      SET stock_reserved = stock_reserved + v_item.qty, updated_at = NOW()
      WHERE sku = v_item.sku;

      INSERT INTO public.inventory_movements (sku, order_id, movement_type, quantity_delta, reason)
      VALUES (v_item.sku, v_order_id, 'reserve', v_item.qty, 'Prepaid checkout hold');
    END IF;
  END LOOP;

  IF v_discount > 0 THEN
    INSERT INTO public.coupon_redemptions (coupon_code, user_id, order_id, status, discount_paise)
    VALUES (
      v_norm_coupon, p_user_id, v_order_id,
      CASE WHEN v_is_cod OR p_mode = 'demo' THEN 'consumed' ELSE 'held' END,
      v_discount
    );
  END IF;

  INSERT INTO public.order_events (order_id, event_type, message)
  VALUES (
    v_order_id,
    CASE WHEN v_is_cod THEN 'order_confirmed_cod' WHEN p_mode = 'demo' THEN 'order_confirmed_simulated' ELSE 'order_created_pending' END,
    CASE WHEN v_is_cod THEN 'Order confirmed — cash on delivery due' WHEN p_mode = 'demo' THEN 'Simulated demo order confirmed — no real funds moved' ELSE 'Order created — awaiting payment confirmation' END
  );

  UPDATE public.idempotency_keys
  SET order_id = v_order_id
  WHERE user_id = p_user_id AND key_value = p_idempotency_key;

  RETURN QUERY SELECT v_order_id, v_order_ref, v_total, FALSE;
END;
$$;

-- 2. Durable transactional settlement shared by verify endpoint & webhook endpoint
CREATE OR REPLACE FUNCTION public.settle_razorpay_payment(
  p_order_id UUID,
  p_provider_order_id TEXT,
  p_provider_payment_id TEXT,
  p_event_id TEXT,
  p_outcome TEXT, -- 'captured' | 'authorized' | 'failed' | 'refunded'
  p_amount_paise BIGINT,
  p_currency TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_line RECORD;
BEGIN
  -- Claim webhook/event idempotently when supplied
  IF p_event_id IS NOT NULL THEN
    INSERT INTO public.webhook_events (event_id, event_type, provider_order_id, provider_payment_id)
    VALUES (p_event_id, p_outcome, p_provider_order_id, p_provider_payment_id)
    ON CONFLICT (event_id) DO NOTHING;

    IF NOT FOUND THEN
      RETURN jsonb_build_object('status', 'duplicate_event', 'event_id', p_event_id);
    END IF;
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'order_not_found');
  END IF;

  IF v_order.mode <> 'razorpay_test' OR v_order.provider_order_id <> p_provider_order_id THEN
    INSERT INTO public.reconciliation_cases (order_id, provider_payment_id, reason)
    VALUES (v_order.id, p_provider_payment_id, 'Mode or provider_order_id mismatch');
    RETURN jsonb_build_object('status', 'reconciliation_required');
  END IF;

  -- Never downgrade a captured order on a delayed failed event
  IF v_order.payment_state = 'captured' AND p_outcome IN ('failed', 'authorized', 'captured') THEN
    IF p_event_id IS NOT NULL THEN
      UPDATE public.webhook_events SET processed_at = NOW(), outcome = 'ignored_already_captured' WHERE event_id = p_event_id;
    END IF;
    RETURN jsonb_build_object('status', 'already_captured', 'order_id', v_order.id);
  END IF;

  IF p_outcome = 'captured' THEN
    IF p_currency <> 'INR' OR p_amount_paise <> v_order.total_paise THEN
      INSERT INTO public.reconciliation_cases (order_id, provider_payment_id, reason)
      VALUES (v_order.id, p_provider_payment_id, 'Amount or currency mismatch on capture');
      RETURN jsonb_build_object('status', 'amount_mismatch');
    END IF;

    -- Late capture after reservation was already released -> exception queue, never silently oversell!
    IF v_order.reservation_released_at IS NOT NULL THEN
      INSERT INTO public.reconciliation_cases (order_id, provider_payment_id, reason)
      VALUES (v_order.id, p_provider_payment_id, 'Late capture after stock reservation release');
      UPDATE public.orders
      SET payment_state = 'captured', captured_paise = p_amount_paise, provider_payment_id = p_provider_payment_id, updated_at = NOW()
      WHERE id = v_order.id;
      RETURN jsonb_build_object('status', 'late_capture_reconciliation', 'order_id', v_order.id);
    END IF;

    IF v_order.reservation_consumed_at IS NULL THEN
      FOR v_line IN SELECT sku, quantity FROM public.order_lines WHERE order_id = v_order.id ORDER BY sku LOOP
        UPDATE public.product_variants
        SET stock_on_hand = stock_on_hand - v_line.quantity,
            stock_reserved = GREATEST(0, stock_reserved - v_line.quantity),
            updated_at = NOW()
        WHERE sku = v_line.sku;

        INSERT INTO public.inventory_movements (sku, order_id, movement_type, quantity_delta, reason)
        VALUES (v_line.sku, v_order.id, 'consume', -v_line.quantity, 'Razorpay Test payment captured');
      END LOOP;

      UPDATE public.coupon_redemptions SET status = 'consumed', updated_at = NOW() WHERE order_id = v_order.id AND status = 'held';
    END IF;

    UPDATE public.orders
    SET payment_state = 'captured',
        fulfilment_state = 'confirmed',
        captured_paise = p_amount_paise,
        provider_payment_id = p_provider_payment_id,
        reservation_consumed_at = COALESCE(reservation_consumed_at, NOW()),
        updated_at = NOW()
    WHERE id = v_order.id;

    INSERT INTO public.order_events (order_id, event_type, message)
    VALUES (v_order.id, 'payment_captured', 'Razorpay Test payment captured and order confirmed');

  ELSIF p_outcome = 'authorized' THEN
    UPDATE public.orders SET payment_state = 'authorized', provider_payment_id = p_provider_payment_id, updated_at = NOW() WHERE id = v_order.id;
    INSERT INTO public.order_events (order_id, event_type, message)
    VALUES (v_order.id, 'payment_authorized', 'Payment authorized — awaiting capture');

  ELSIF p_outcome = 'failed' THEN
    INSERT INTO public.payment_attempts (order_id, provider_order_id, provider_payment_id, status, amount_paise)
    VALUES (v_order.id, p_provider_order_id, p_provider_payment_id, 'failed', p_amount_paise);
    UPDATE public.orders SET payment_state = 'failed', updated_at = NOW() WHERE id = v_order.id;
    INSERT INTO public.order_events (order_id, event_type, message)
    VALUES (v_order.id, 'payment_failed', 'Payment attempt failed — basket retained for retry');
  END IF;

  IF p_event_id IS NOT NULL THEN
    UPDATE public.webhook_events SET processed_at = NOW(), outcome = p_outcome WHERE event_id = p_event_id;
  END IF;

  RETURN jsonb_build_object('status', p_outcome, 'order_id', v_order.id);
END;
$$;

-- 3. Release expired reservations safely at most once
CREATE OR REPLACE FUNCTION public.release_expired_reservations()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order RECORD;
  v_line RECORD;
  v_count INTEGER := 0;
BEGIN
  FOR v_order IN
    SELECT id FROM public.orders
    WHERE reservation_consumed_at IS NULL
      AND reservation_released_at IS NULL
      AND reservation_expires_at IS NOT NULL
      AND reservation_expires_at < NOW()
      AND payment_state IN ('pending', 'failed', 'unpaid')
    FOR UPDATE SKIP LOCKED
  LOOP
    FOR v_line IN SELECT sku, quantity FROM public.order_lines WHERE order_id = v_order.id ORDER BY sku LOOP
      UPDATE public.product_variants
      SET stock_reserved = GREATEST(0, stock_reserved - v_line.quantity), updated_at = NOW()
      WHERE sku = v_line.sku;

      INSERT INTO public.inventory_movements (sku, order_id, movement_type, quantity_delta, reason)
      VALUES (v_line.sku, v_order.id, 'release', v_line.quantity, 'Expired checkout hold released');
    END LOOP;

    UPDATE public.coupon_redemptions SET status = 'released', updated_at = NOW() WHERE order_id = v_order.id AND status = 'held';
    UPDATE public.orders SET reservation_released_at = NOW(), fulfilment_state = 'cancelled', updated_at = NOW() WHERE id = v_order.id;
    INSERT INTO public.order_events (order_id, event_type, message)
    VALUES (v_order.id, 'reservation_expired', 'Payment window expired — reservation released');
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- 4. Database-backed fixed-window rate limiter
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket_key TEXT,
  p_limit INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.rate_limits%ROWTYPE;
BEGIN
  SELECT * INTO v_row FROM public.rate_limits WHERE bucket_key = p_bucket_key FOR UPDATE;
  IF NOT FOUND OR v_row.window_start + make_interval(secs => p_window_seconds) <= NOW() THEN
    INSERT INTO public.rate_limits (bucket_key, window_start, request_count)
    VALUES (p_bucket_key, NOW(), 1)
    ON CONFLICT (bucket_key) DO UPDATE SET window_start = NOW(), request_count = 1;
    RETURN TRUE;
  END IF;
  IF v_row.request_count >= p_limit THEN
    RETURN FALSE;
  END IF;
  UPDATE public.rate_limits SET request_count = request_count + 1 WHERE bucket_key = p_bucket_key;
  RETURN TRUE;
END;
$$;

-- 5. Admin fulfilment transition guard (NEVER lets an admin manually capture a Razorpay payment)
CREATE OR REPLACE FUNCTION public.admin_transition_order(
  p_actor_id UUID,
  p_order_id UUID,
  p_fulfilment_state TEXT,
  p_mark_cod_collected BOOLEAN DEFAULT FALSE,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
BEGIN
  IF NOT public.is_admin(p_actor_id) THEN
    RAISE EXCEPTION 'FORBIDDEN_ADMIN_ONLY';
  END IF;
  IF p_fulfilment_state NOT IN ('pending', 'confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'INVALID_FULFILMENT_STATE';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ORDER_NOT_FOUND';
  END IF;

  IF p_mark_cod_collected AND v_order.payment_method <> 'cod' THEN
    RAISE EXCEPTION 'CANNOT_MARK_NON_COD_CAPTURED';
  END IF;

  UPDATE public.orders
  SET fulfilment_state = p_fulfilment_state,
      payment_state = CASE
        WHEN p_mark_cod_collected AND payment_method = 'cod' AND payment_state = 'cod_due' THEN 'cod_collected'
        ELSE payment_state
      END,
      updated_at = NOW()
  WHERE id = v_order.id;

  INSERT INTO public.order_events (order_id, event_type, message, actor_id)
  VALUES (
    v_order.id,
    'admin_update',
    COALESCE(p_note, 'Admin updated fulfilment to ' || p_fulfilment_state),
    p_actor_id
  );

  INSERT INTO public.admin_audit_log (actor_id, action, entity_type, entity_id, details)
  VALUES (
    p_actor_id,
    'order_transition',
    'order',
    v_order.id::TEXT,
    jsonb_build_object('fulfilment_state', p_fulfilment_state, 'cod_collected', p_mark_cod_collected)
  );

  RETURN jsonb_build_object('status', 'updated', 'order_id', v_order.id, 'fulfilment_state', p_fulfilment_state);
END;
$$;

-- Strictly lock down RPC execution to service_role
REVOKE ALL ON FUNCTION public.create_checkout_order(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.settle_razorpay_payment(UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_expired_reservations() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_transition_order(UUID, UUID, TEXT, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.create_checkout_order(UUID, TEXT, TEXT, TEXT, TEXT, JSONB, JSONB, TEXT, TEXT, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.settle_razorpay_payment(UUID, TEXT, TEXT, TEXT, TEXT, BIGINT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_expired_reservations() TO service_role;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) TO service_role;
GRANT EXECUTE ON FUNCTION public.admin_transition_order(UUID, UUID, TEXT, BOOLEAN, TEXT) TO service_role;
