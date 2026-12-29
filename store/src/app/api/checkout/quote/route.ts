import { NextResponse } from "next/server";
import { z } from "zod";
import { getCatalogue } from "@/lib/catalogue";
import { getRuntimeConfig, isSameOriginWrite } from "@/lib/config";
import { calculateQuote, isSensitiveProduct, MAX_QTY_PER_SKU } from "@/lib/pricing";
import { lookupDeliveryZone } from "@/lib/serviceability";
import type { PricedItem } from "@/lib/types";

const quoteSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            sku: z.string().min(3).max(40),
            quantity: z.number().int().min(1).max(MAX_QTY_PER_SKU),
          })
          .strict()
      )
      .min(1, "Add at least one item before requesting a quote.")
      .max(50),
    couponCode: z.string().max(32).optional().nullable(),
    pinCode: z.string().max(10).optional(),
    intent: z.enum(["cart", "buy_now"]).default("cart"),
  })
  .strict();

export async function POST(request: Request) {
  if (!isSameOriginWrite(request)) {
    return NextResponse.json({ error: "Cross-origin write blocked." }, { status: 403 });
  }
  const rawText = await request.text();
  if (rawText.length > 32_768) {
    return NextResponse.json({ error: "Payload too large." }, { status: 413 });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = quoteSchema.safeParse(parsedBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid quote request.", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const cfg = getRuntimeConfig();
  if (!cfg.modeValid) {
    return NextResponse.json({ error: cfg.errorMessage }, { status: 503 });
  }

  const cat = getCatalogue();
  const pricedItems: PricedItem[] = [];
  for (const reqItem of parsed.data.items) {
    const match = cat.productBySku.get(reqItem.sku);
    if (!match) {
      return NextResponse.json(
        { error: `Unknown SKU: ${reqItem.sku}` },
        { status: 400 }
      );
    }
    const variant = match.product.variants[match.skuIndex];
    if (!variant || variant.stock < reqItem.quantity) {
      return NextResponse.json(
        { error: `Insufficient stock for ${match.product.title} (${variant?.label ?? reqItem.sku}).` },
        { status: 409 }
      );
    }
    pricedItems.push({
      productId: match.product.id,
      sku: variant.sku,
      title: match.product.title,
      variantLabel: variant.label,
      category: match.product.category,
      image: match.product.image,
      imageAlt: match.product.imageAlt,
      width: match.product.width,
      height: match.product.height,
      pricePaise: match.product.pricePaise,
      mrpPaise: match.product.mrpPaise,
      quantity: reqItem.quantity,
      stock: variant.stock,
      isSensitive: isSensitiveProduct(match.product),
    });
  }

  const delivery = parsed.data.pinCode
    ? lookupDeliveryZone(parsed.data.pinCode)
    : null;
  const quote = calculateQuote(pricedItems, parsed.data.couponCode);

  return NextResponse.json({
    mode: cfg.mode,
    intent: parsed.data.intent,
    items: pricedItems,
    quote,
    delivery,
    expiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
  });
}
