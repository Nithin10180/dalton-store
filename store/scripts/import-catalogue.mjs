#!/usr/bin/env node
/**
 * Reproducible, idempotent catalogue importer for DALTON store/.
 * Reads ONLY canonical starter files (never CSV, XLSX, exports/, or preview/catalog.js).
 * Validates all 1,050 products, 21 departments, 290 groups, 1,843 variant SKUs,
 * case-exact local WebP paths, SHA-256 hashes, magic bytes, and coverage.json.
 * Copies assets once into store/ without ever resetting runtime stock or orders.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STORE_ROOT = path.resolve(__dirname, "..");

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const allowExpanded = args.includes("--allow-expanded");
const sourceArg = args.find((a) => a.startsWith("--source="));
const SOURCE_ROOT = sourceArg
  ? path.resolve(sourceArg.slice("--source=".length))
  : path.resolve(STORE_ROOT, "..");

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function isWebp(buf) {
  return (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  );
}

function existsCaseExact(baseDir, relPosix) {
  const parts = relPosix.split("/").filter(Boolean);
  let current = baseDir;
  for (const part of parts) {
    if (part === "." || part === ".." || part.includes("\\") || part.includes(":")) {
      return false;
    }
    if (!fs.existsSync(current)) return false;
    const entries = fs.readdirSync(current);
    if (!entries.includes(part)) return false;
    current = path.join(current, part);
  }
  return true;
}

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else results.push(full);
  }
  return results;
}

function copyIfChanged(src, dest) {
  const srcBuf = fs.readFileSync(src);
  if (fs.existsSync(dest)) {
    const destBuf = fs.readFileSync(dest);
    if (sha256(srcBuf) === sha256(destBuf)) return false;
  }
  if (!dryRun) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, srcBuf);
  }
  return true;
}

function main() {
  const productsPath = path.join(SOURCE_ROOT, "data", "products.json");
  const departmentsPath = path.join(SOURCE_ROOT, "data", "departments.json");
  const photoSourcesPath = path.join(SOURCE_ROOT, "data", "photo-sources.json");
  const coveragePath = path.join(SOURCE_ROOT, "data", "coverage.json");
  const conceptsPath = path.join(SOURCE_ROOT, "data", "approved-concepts.json");

  for (const required of [
    productsPath,
    departmentsPath,
    photoSourcesPath,
    coveragePath,
    conceptsPath,
  ]) {
    if (!fs.existsSync(required)) {
      throw new Error(`Required canonical input missing: ${required}`);
    }
  }

  const products = readJson(productsPath);
  const departments = readJson(departmentsPath);
  const photoSources = readJson(photoSourcesPath);
  const coverage = readJson(coveragePath);
  const conceptsPayload = readJson(conceptsPath);
  const concepts = Array.isArray(conceptsPayload)
    ? conceptsPayload
    : conceptsPayload.products ?? [];

  const errors = [];
  if (!Array.isArray(products) || products.length === 0) {
    throw new Error("data/products.json must be a non-empty array.");
  }

  const seenIds = new Set();
  const seenSlugs = new Set();
  const seenTitles = new Set();
  const seenImages = new Set();
  const seenSkus = new Set();
  const seenHashes = new Set();
  const groupKeys = new Set();
  const deptCounts = new Map();
  const referencedFiles = new Set();
  const sourceById = new Map(photoSources.map((entry) => [entry.id, entry]));

  let totalBytes = 0;
  let largestImageBytes = 0;
  let longSideAtMost256 = 0;

  for (const product of products) {
    if (typeof product.id !== "string" || !/^DLT-\d{3,}$/.test(product.id)) {
      errors.push(`Invalid product ID: ${String(product.id)}`);
      continue;
    }
    const idNum = Number(product.id.slice(4));
    if (!allowExpanded && idNum >= 101 && idNum <= 200) {
      errors.push(`Reserved concept ID leaked into active products: ${product.id}`);
    }
    if (seenIds.has(product.id)) errors.push(`Duplicate ID: ${product.id}`);
    if (seenSlugs.has(product.slug)) errors.push(`Duplicate slug: ${product.id} (${product.slug})`);
    if (seenTitles.has(product.title)) errors.push(`Duplicate title: ${product.id}`);
    if (seenImages.has(product.image)) errors.push(`Duplicate image path: ${product.id} (${product.image})`);
    seenIds.add(product.id);
    seenSlugs.add(product.slug);
    seenTitles.add(product.title);
    seenImages.add(product.image);

    if (!Number.isSafeInteger(product.pricePaise) || product.pricePaise <= 0) {
      errors.push(`Invalid pricePaise on ${product.id}: ${product.pricePaise}`);
    }
    if (
      !Number.isSafeInteger(product.mrpPaise) ||
      product.mrpPaise < product.pricePaise
    ) {
      errors.push(`Invalid mrpPaise on ${product.id}: ${product.mrpPaise} < ${product.pricePaise}`);
    }
    if (!product.demoOnly) {
      errors.push(`Product ${product.id} must have demoOnly: true`);
    }
    if (!Array.isArray(product.variants) || product.variants.length === 0) {
      errors.push(`Product ${product.id} has no variants`);
    } else {
      for (const variant of product.variants) {
        if (typeof variant.sku !== "string" || !variant.sku.trim()) {
          errors.push(`Invalid SKU on ${product.id}`);
        } else if (seenSkus.has(variant.sku)) {
          errors.push(`Duplicate SKU: ${variant.sku} (${product.id})`);
        } else {
          seenSkus.add(variant.sku);
        }
        if (!Number.isSafeInteger(variant.stock) || variant.stock < 0) {
          errors.push(`Invalid stock on ${product.id}/${variant.sku}: ${variant.stock}`);
        }
      }
    }

    deptCounts.set(product.category, (deptCounts.get(product.category) ?? 0) + 1);
    groupKeys.add(`${product.category}::${product.subcategory}`);

    if (
      typeof product.image !== "string" ||
      !product.image.startsWith("/products/") ||
      !product.image.endsWith(".webp") ||
      product.image.includes("..")
    ) {
      errors.push(`Invalid image path on ${product.id}: ${String(product.image)}`);
      continue;
    }

    const photoRecord = sourceById.get(product.id);
    if (!photoRecord) {
      errors.push(`Missing photo-sources.json entry for ${product.id}`);
      continue;
    }
    if (photoRecord.image !== product.image) {
      errors.push(`Manifest mismatch for ${product.id}: ${product.image} !== ${photoRecord.image}`);
    }

    const relPublicPath = `public${product.image}`;
    if (!existsCaseExact(SOURCE_ROOT, relPublicPath)) {
      errors.push(`Missing or wrong-case image file for ${product.id}: ${relPublicPath}`);
      continue;
    }

    const absImagePath = path.join(SOURCE_ROOT, relPublicPath);
    const buf = fs.readFileSync(absImagePath);
    if (!isWebp(buf)) {
      errors.push(`File is not a valid WebP container for ${product.id}: ${relPublicPath}`);
    }
    const digest = sha256(buf);
    if (digest !== photoRecord.sha256) {
      errors.push(`SHA-256 mismatch for ${product.id} (${relPublicPath}): got ${digest}, expected ${photoRecord.sha256}`);
    }
    if (seenHashes.has(digest)) {
      errors.push(`Duplicate image SHA-256 on ${product.id}: ${relPublicPath}`);
    }
    seenHashes.add(digest);
    referencedFiles.add(path.resolve(absImagePath));

    totalBytes += buf.length;
    if (buf.length > largestImageBytes) largestImageBytes = buf.length;
    if (Math.max(product.width, product.height) <= 256) longSideAtMost256++;
  }

  // Check unused files in public/products/
  const allDiskPhotos = walkFiles(path.join(SOURCE_ROOT, "public", "products"));
  const unusedPhotos = allDiskPhotos
    .filter((file) => !referencedFiles.has(path.resolve(file)))
    .map((file) => path.relative(SOURCE_ROOT, file));
  if (unusedPhotos.length > 0) {
    errors.push(`Unused files in public/products/: ${unusedPhotos.slice(0, 10).join(", ")}`);
  }

  // Baseline assertions matching coverage.json
  if (!allowExpanded) {
    if (products.length !== 1050) errors.push(`Expected 1050 products, got ${products.length}`);
    if (departments.length !== 21) errors.push(`Expected 21 departments, got ${departments.length}`);
    for (const dept of departments) {
      const count = deptCounts.get(dept.key) ?? 0;
      if (count !== 50) errors.push(`Department ${dept.key} has ${count} products, expected 50`);
    }
    if (groupKeys.size !== coverage.groups) errors.push(`Expected ${coverage.groups} groups, got ${groupKeys.size}`);
    if (seenSkus.size !== coverage.variants) errors.push(`Expected ${coverage.variants} SKUs, got ${seenSkus.size}`);
    if (seenHashes.size !== coverage.uniqueHashes) errors.push(`Expected ${coverage.uniqueHashes} unique hashes, got ${seenHashes.size}`);
    if (totalBytes !== coverage.totalImageBytes) errors.push(`totalImageBytes mismatch: ${totalBytes} !== ${coverage.totalImageBytes}`);
    if (largestImageBytes !== coverage.largestImageBytes) errors.push(`largestImageBytes mismatch: ${largestImageBytes} !== ${coverage.largestImageBytes}`);
    if (longSideAtMost256 !== coverage.longSideAtMost256) errors.push(`longSideAtMost256 mismatch: ${longSideAtMost256} !== ${coverage.longSideAtMost256}`);
  }

  if (concepts.length !== 100) {
    errors.push(`Expected 100 unpublished concepts, got ${concepts.length}`);
  }

  if (errors.length > 0) {
    console.error(`Catalogue validation FAILED with ${errors.length} error(s):`);
    for (const err of errors.slice(0, 40)) console.error(`  - ${err}`);
    process.exit(1);
  }

  // Idempotent copy into store/
  let copiedData = 0;
  let copiedImages = 0;
  let copiedMisc = 0;

  const dataFiles = [
    "products.json",
    "departments.json",
    "photo-sources.json",
    "coverage.json",
    "approved-concepts.json",
  ];
  for (const name of dataFiles) {
    const src = path.join(SOURCE_ROOT, "data", name);
    const dest = path.join(STORE_ROOT, "data", name);
    if (copyIfChanged(src, dest)) copiedData++;
  }

  for (const product of products) {
    const src = path.join(SOURCE_ROOT, `public${product.image}`);
    const dest = path.join(STORE_ROOT, `public${product.image}`);
    if (copyIfChanged(src, dest)) copiedImages++;
  }

  // Copy local Plus Jakarta Sans variable font
  const fontSrc = path.join(SOURCE_ROOT, "preview", "jakarta.woff2");
  if (fs.existsSync(fontSrc)) {
    const fontDest = path.join(STORE_ROOT, "public", "fonts", "plus-jakarta-sans.woff2");
    if (copyIfChanged(fontSrc, fontDest)) copiedMisc++;
  }

  // Copy attribution licenses into store/licenses and store/public/licenses
  const licensesDir = path.join(SOURCE_ROOT, "licenses");
  if (fs.existsSync(licensesDir)) {
    for (const file of fs.readdirSync(licensesDir)) {
      const src = path.join(licensesDir, file);
      if (fs.statSync(src).isFile()) {
        if (copyIfChanged(src, path.join(STORE_ROOT, "licenses", file))) copiedMisc++;
        if (copyIfChanged(src, path.join(STORE_ROOT, "public", "licenses", file))) copiedMisc++;
      }
    }
  }

  // Write deterministic import manifest (no wall-clock timestamps so re-runs are identical)
  const manifest = {
    schemaVersion: 1,
    products: products.length,
    departments: departments.length,
    groups: groupKeys.size,
    variants: seenSkus.size,
    uniqueHashes: seenHashes.size,
    unpublishedConcepts: concepts.length,
    totalImageBytes: totalBytes,
    largestImageBytes,
    longSideAtMost256,
    productsSha256: sha256(fs.readFileSync(productsPath)),
    photoSourcesSha256: sha256(fs.readFileSync(photoSourcesPath)),
    runtimeStockTouched: false,
    runtimeOrdersTouched: false,
  };
  const manifestPath = path.join(STORE_ROOT, "data", "import-manifest.json");
  const manifestJson = JSON.stringify(manifest, null, 2) + "\n";
  if (!dryRun) {
    const prev = fs.existsSync(manifestPath) ? fs.readFileSync(manifestPath, "utf8") : null;
    if (prev !== manifestJson) {
      fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
      fs.writeFileSync(manifestPath, manifestJson);
    }
  }

  console.log(
    JSON.stringify(
      {
        status: dryRun ? "validated_dry_run" : "imported",
        products: products.length,
        departments: departments.length,
        groups: groupKeys.size,
        variants: seenSkus.size,
        uniqueHashes: seenHashes.size,
        unpublishedConcepts: concepts.length,
        totalImageBytes: totalBytes,
        largestImageBytes,
        longSideAtMost256,
        copiedData,
        copiedImages,
        copiedMisc,
        runtimeStockTouched: false,
        runtimeOrdersTouched: false,
      },
      null,
      2
    )
  );
}

main();
