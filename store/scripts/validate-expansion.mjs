#!/usr/bin/env node
/**
 * Disabled-by-default expansion batch validator (target: 2,100 products / 100 per department).
 * Runs purely locally with zero network calls.
 * Usage: node scripts/validate-expansion.mjs --input=batch.json [--dry-run]
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const STORE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const enabled = process.env.ENABLE_EXPANSION_IMPORT === "true";
const inputArg = args.find((a) => a.startsWith("--input="));

const existingProducts = JSON.parse(
  fs.readFileSync(path.join(STORE_ROOT, "data", "products.json"), "utf8")
);
const departments = JSON.parse(
  fs.readFileSync(path.join(STORE_ROOT, "data", "departments.json"), "utf8")
);
const existingPhotos = JSON.parse(
  fs.readFileSync(path.join(STORE_ROOT, "data", "photo-sources.json"), "utf8")
);

function buildGapReport() {
  const targetPerDept = 100;
  return departments.map((d) => {
    const current = existingProducts.filter((p) => p.category === d.key).length;
    const missingApprovedGroups = d.approvedScope.filter((g) => !(g in d.groups));
    return {
      department: d.key,
      current,
      target: targetPerDept,
      needed: Math.max(0, targetPerDept - current),
      stockedGroups: Object.keys(d.groups).length,
      missingApprovedGroups,
    };
  });
}

if (!inputArg) {
  const gaps = buildGapReport();
  console.log(
    JSON.stringify(
      {
        expansionImportEnabled: enabled,
        mode: "report_only",
        currentProducts: existingProducts.length,
        targetProducts: departments.length * 100,
        additionalPhotosNeeded: departments.length * 100 - existingProducts.length,
        checklist: [
          "Creator/author attribution verified",
          "Source URL and license URL recorded",
          "Supplier reference / rights clearance proof saved",
          "Exact product type & safe relative WebP path verified",
          "Decoded pixel dimensions, byte size, and unique SHA-256 recorded",
          "No EXIF location metadata; descriptive alt text provided",
          "Integer paise pricing validated (pricePaise > 0, mrpPaise >= pricePaise)",
        ],
        departments: gaps,
      },
      null,
      2
    )
  );
  process.exit(0);
}

const inputPath = path.resolve(inputArg.slice("--input=".length));
if (!fs.existsSync(inputPath)) {
  console.error(`Batch file not found: ${inputPath}`);
  process.exit(1);
}

const batch = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const existingIds = new Set(existingProducts.map((p) => p.id));
const existingHashes = new Set(existingPhotos.map((p) => p.sha256));
const existingSkus = new Set(existingProducts.flatMap((p) => p.variants.map((v) => v.sku)));
const errors = [];

for (const item of Array.isArray(batch) ? batch : []) {
  if (typeof item.id !== "string" || !/^DLT-\d{3,}$/.test(item.id)) {
    errors.push(`Invalid ID: ${String(item.id)}`);
  } else if (existingIds.has(item.id)) {
    errors.push(`Duplicate existing ID: ${item.id}`);
  }
  if (!Number.isSafeInteger(item.pricePaise) || item.pricePaise <= 0) {
    errors.push(`Invalid pricePaise on ${item.id}`);
  }
  if (!Number.isSafeInteger(item.mrpPaise) || item.mrpPaise < item.pricePaise) {
    errors.push(`Invalid mrpPaise on ${item.id}`);
  }
  if (!item.sha256 || existingHashes.has(item.sha256)) {
    errors.push(`Missing or duplicate photo SHA-256 on ${item.id}`);
  }
  if (!item.sourceUrl || !item.licenseUrl || !item.author) {
    errors.push(`Missing rights/attribution metadata on ${item.id}`);
  }
  if (!item.width || !item.height || item.width < 200 || item.height < 200 || item.width > 4000 || item.height > 4000) {
    errors.push(`Extreme or missing dimensions on ${item.id}`);
  }
  for (const v of item.variants ?? []) {
    if (existingSkus.has(v.sku)) errors.push(`Duplicate SKU: ${v.sku}`);
  }
  if (item.localPath && fs.existsSync(item.localPath)) {
    const digest = crypto.createHash("sha256").update(fs.readFileSync(item.localPath)).digest("hex");
    if (digest !== item.sha256) errors.push(`Local file hash mismatch on ${item.id}`);
  }
}

console.log(
  JSON.stringify(
    {
      expansionImportEnabled: enabled,
      dryRun: true,
      note: enabled
        ? "Validated only. Review batch before promoting to catalogue."
        : "Expansion import is disabled by default (ENABLE_EXPANSION_IMPORT=false).",
      candidateCount: Array.isArray(batch) ? batch.length : 0,
      errors,
    },
    null,
    2
  )
);
process.exit(errors.length ? 1 : 0);
