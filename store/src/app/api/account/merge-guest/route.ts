import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOriginWrite } from "@/lib/config";
import { MAX_QTY_PER_SKU } from "@/lib/pricing";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const mergeSchema = z
  .object({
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
 * Merges guest cart lines and saved product IDs ONCE into the authenticated
 * customer's Supabase Postgres cart and wishlist (never merges demo orders!).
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
  let mergedCartLines = 0;
  let mergedSaved = 0;

  // Ensure user cart row exists under RLS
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
      for (const line of parsed.data.cart) {
        const { data: existing } = await supabase
          .from("cart_lines")
          .select("quantity")
          .eq("cart_id", cartRow.id)
          .eq("sku", line.sku)
          .maybeSingle();

        const nextQty = Math.min(
          MAX_QTY_PER_SKU,
          (existing?.quantity ?? 0) + line.quantity
        );
        const { error: upsertErr } = await supabase.from("cart_lines").upsert(
          {
            cart_id: cartRow.id,
            sku: line.sku,
            quantity: nextQty,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "cart_id,sku" }
        );
        if (!upsertErr) mergedCartLines++;
      }
    }
  }

  if (parsed.data.saved.length > 0) {
    for (const productId of parsed.data.saved) {
      const { error: saveErr } = await supabase
        .from("saved_items")
        .upsert(
          { user_id: userId, product_id: productId },
          { onConflict: "user_id,product_id", ignoreDuplicates: true }
        );
      if (!saveErr) mergedSaved++;
    }
  }

  return NextResponse.json({
    ok: true,
    mergedCartLines,
    mergedSaved,
    demoOrdersMerged: 0,
  });
}
