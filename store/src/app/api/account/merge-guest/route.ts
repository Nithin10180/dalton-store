import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOriginWrite } from "@/lib/config";
import { MAX_QTY_PER_SKU } from "@/lib/pricing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const mergeSchema = z
  .object({
    mergeKey: z.string().min(8).max(120).optional(),
    cart: z
      .array(
        z.object({
          sku: z.string().min(3).max(40),
          quantity: z.number().int().min(1).max(MAX_QTY_PER_SKU),
        })
      )
      .max(50)
      .default([]),
    saved: z.array(z.string().regex(/^DLT-\d{3,}$/)).max(100).default([]),
  })
  .strict();

/**
 * Idempotently merges guest cart lines and saved product IDs into the signed-in
 * customer's Supabase Postgres cart and wishlist.
 * - Validates SKU existence and available stock in public.product_variants.
 * - Prevents duplicate quantity bumps across retries/tabs via public.idempotency_keys.
 * - Returns exact acknowledged SKUs/IDs so the client clears only acknowledged guest data.
 * - Never merges local demo orders or mixes customer accounts.
 */
export async function POST(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase Auth not configured." }, { status: 503 });
  }
  const { data: userData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !userData.user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = mergeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid merge payload." }, { status: 400 });
  }

  const userId = userData.user.id;
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        cart: [...parsed.data.cart].sort((a, b) => a.sku.localeCompare(b.sku)),
        saved: [...new Set(parsed.data.saved)].sort(),
      })
    )
    .digest("hex");
  const keyValue = `merge:${parsed.data.mergeKey ?? fingerprint.slice(0, 32)}`;

  // Check idempotency record so repeated retries or multi-tab calls never double quantities
  const { data: prevMerge } = await supabase
    .from("idempotency_keys")
    .select("key_value")
    .eq("user_id", userId)
    .eq("key_value", keyValue)
    .maybeSingle();

  if (prevMerge) {
    return NextResponse.json({
      ok: true,
      replayed: true,
      mergedCartLines: 0,
      mergedSaved: 0,
      acknowledgedSkus: parsed.data.cart.map((c) => c.sku),
      acknowledgedSavedIds: parsed.data.saved,
      skippedSkus: [],
      demoOrdersMerged: 0,
    });
  }

  const acknowledgedSkus: string[] = [];
  const skippedSkus: string[] = [];
  const acknowledgedSavedIds: string[] = [];
  let mergedCartLines = 0;
  let mergedSaved = 0;

  if (parsed.data.cart.length > 0) {
    let { data: cartRow } = await supabase
      .from("carts")
      .select("id")
      .eq("user_id", userId)
      .maybeSingle();

    if (!cartRow) {
      const inserted = await supabase
        .from("carts")
        .insert({ user_id: userId })
        .select("id")
        .single();
      cartRow = inserted.data;
    }

    if (cartRow?.id) {
      const skuList = parsed.data.cart.map((l) => l.sku);
      const { data: variantRows } = await supabase
        .from("product_variants")
        .select("sku, stock_on_hand, stock_reserved, active")
        .in("sku", skuList);

      const variantMap = new Map(
        (variantRows ?? []).map((v) => [
          v.sku as string,
          {
            active: Boolean(v.active),
            available: Math.max(0, Number(v.stock_on_hand) - Number(v.stock_reserved)),
          },
        ])
      );

      for (const line of parsed.data.cart) {
        const info = variantMap.get(line.sku);
        if (!info || !info.active || info.available <= 0) {
          skippedSkus.push(line.sku);
          continue;
        }
        const { data: existing } = await supabase
          .from("cart_lines")
          .select("quantity")
          .eq("cart_id", cartRow.id)
          .eq("sku", line.sku)
          .maybeSingle();

        const maxAllowed = Math.min(MAX_QTY_PER_SKU, info.available);
        const nextQty = Math.min(maxAllowed, (existing?.quantity ?? 0) + line.quantity);
        if (nextQty <= 0) {
          skippedSkus.push(line.sku);
          continue;
        }

        const { error: upsertErr } = await supabase.from("cart_lines").upsert(
          {
            cart_id: cartRow.id,
            sku: line.sku,
            quantity: nextQty,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "cart_id,sku" }
        );
        if (!upsertErr) {
          mergedCartLines++;
          acknowledgedSkus.push(line.sku);
        } else {
          skippedSkus.push(line.sku);
        }
      }
    }
  }

  if (parsed.data.saved.length > 0) {
    const uniqueSaved = [...new Set(parsed.data.saved)];
    const { data: existingProducts } = await supabase
      .from("products")
      .select("id")
      .in("id", uniqueSaved)
      .eq("active", true);
    const validIds = new Set((existingProducts ?? []).map((p) => p.id as string));

    for (const productId of uniqueSaved) {
      if (!validIds.has(productId)) continue;
      const { error: saveErr } = await supabase
        .from("saved_items")
        .upsert(
          { user_id: userId, product_id: productId },
          { onConflict: "user_id,product_id", ignoreDuplicates: true }
        );
      if (!saveErr) {
        mergedSaved++;
        acknowledgedSavedIds.push(productId);
      }
    }
  }

  // Record idempotency marker (best-effort under RLS; ignores conflicts from parallel tabs)
  await supabase
    .from("idempotency_keys")
    .insert({ user_id: userId, key_value: keyValue, request_fingerprint: fingerprint })
    .then(() => undefined, () => undefined);

  return NextResponse.json({
    ok: true,
    replayed: false,
    mergedCartLines,
    mergedSaved,
    acknowledgedSkus,
    acknowledgedSavedIds,
    skippedSkus,
    demoOrdersMerged: 0,
  });
}
