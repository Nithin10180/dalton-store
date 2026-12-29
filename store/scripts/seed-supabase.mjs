#!/usr/bin/env node
/**
 * Byte-exact, idempotent Supabase catalogue importer using store/data/*.json.
 * Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from environment or .env.local
 * (never prints or commits secrets).
 * NEVER resets sold stock_on_hand or stock_reserved on existing variants!
 * NEVER uploads product WebP images to Supabase Storage (they stay local in public/products/).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STORE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Minimal .env.local loader (does not log values)
const envLocalPath = path.join(STORE_ROOT, ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!supabaseUrl || !secretKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in environment or store/.env.local.\n" +
      "Add SUPABASE_SECRET_KEY from Supabase Dashboard -> Settings -> API Keys (never commit it)."
  );
  process.exit(1);
}

const readJson = (f) => JSON.parse(fs.readFileSync(path.join(STORE_ROOT, "data", f), "utf8"));

async function upsertBatch(table, rows, onConflict, ignoreDuplicates = false) {
  const prefer = ignoreDuplicates
    ? "resolution=ignore-duplicates,return=minimal"
    : "resolution=merge-duplicates,return=minimal";
  const res = await fetch(
    `${supabaseUrl}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: "POST",
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        Prefer: prefer,
      },
      body: JSON.stringify(rows),
    }
  );
  if (!res.ok) {
    const msg = await res.text();
    throw new Error(`Upsert ${table} failed (HTTP ${res.status}): ${msg}`);
  }
}

async function seedAll() {
  const departments = readJson("departments.json");
  const products = readJson("products.json");
  const photoSources = readJson("photo-sources.json");
  const conceptsRaw = readJson("approved-concepts.json");
  const concepts = Array.isArray(conceptsRaw) ? conceptsRaw : conceptsRaw.products ?? [];

  await upsertBatch(
    "departments",
    departments.map((d) => ({
      key: d.key,
      display_name: d.display,
      slug: d.slug,
      cover_product_id: d.coverId,
      approved_scope: d.approvedScope,
    })),
    "key"
  );

  const productRows = products.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    department_key: p.category,
    subcategory: p.subcategory,
    product_type: p.productType,
    brand: p.brand,
    audience: p.audience,
    collection: p.collection || null,
    character_tag: p.character || null,
    price_paise: p.pricePaise,
    mrp_paise: p.mrpPaise,
    currency: p.currency || "INR",
    image_path: p.image,
    image_alt: p.imageAlt,
    width_px: p.width,
    height_px: p.height,
    option_name: p.optionName || null,
    keywords: p.keywords || "",
    specs: p.specs || [],
    demo_only: Boolean(p.demoOnly),
    active: true,
  }));

  for (let i = 0; i < productRows.length; i += 100) {
    await upsertBatch("products", productRows.slice(i, i + 100), "id");
  }

  // Variants use ignore-duplicates so re-running NEVER resets stock_on_hand or stock_reserved!
  const variantRows = products.flatMap((p) =>
    p.variants.map((v, idx) => ({
      sku: v.sku,
      product_id: p.id,
      label: v.label,
      sort_order: idx,
      stock_on_hand: v.stock,
      stock_reserved: 0,
      active: true,
    }))
  );
  for (let i = 0; i < variantRows.length; i += 200) {
    await upsertBatch("product_variants", variantRows.slice(i, i + 200), "sku", true);
  }

  const photoRows = photoSources.map((s) => ({
    product_id: s.id,
    image_path: s.image,
    provider: s.provider,
    source_url: s.source,
    download_url: s.download || null,
    provider_terms_url: s.providerTerms,
    author: s.author,
    sha256: s.sha256,
    original_sha256: s.originalSha256 || null,
    bytes_size: s.bytes,
    width_px: s.width,
    height_px: s.height,
    changes: s.changes,
  }));
  for (let i = 0; i < photoRows.length; i += 100) {
    await upsertBatch("photo_sources", photoRows.slice(i, i + 100), "product_id");
  }

  await upsertBatch(
    "approved_concepts",
    concepts.map((c) => ({
      id: c.id,
      name: c.name,
      department_key: c.department,
      product_type: c.type,
      audience: c.audience,
      phase: c.phase,
      selection_notes: c.selection || null,
      collection: c.collection || null,
      character_tag: c.character || null,
      candidate_brand: c.candidateBrand || null,
      publish: false,
    })),
    "id",
    true
  );

  console.log(
    JSON.stringify(
      {
        status: "seeded_idempotently",
        departments: departments.length,
        products: productRows.length,
        variantsAttemptedIgnoreDup: variantRows.length,
        photoSources: photoRows.length,
        approvedConcepts: concepts.length,
        storageImagesUploaded: 0,
      },
      null,
      2
    )
  );
}

seedAll().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
