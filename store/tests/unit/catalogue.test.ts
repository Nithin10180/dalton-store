import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { CoverageSummary, Department, PhotoSource, Product } from "../../src/lib/types";

const root = path.resolve(process.cwd());
const products = JSON.parse(
  fs.readFileSync(path.join(root, "data", "products.json"), "utf8")
) as Product[];
const departments = JSON.parse(
  fs.readFileSync(path.join(root, "data", "departments.json"), "utf8")
) as Department[];
const photos = JSON.parse(
  fs.readFileSync(path.join(root, "data", "photo-sources.json"), "utf8")
) as PhotoSource[];
const coverage = JSON.parse(
  fs.readFileSync(path.join(root, "data", "coverage.json"), "utf8")
) as CoverageSummary;

test("Self-contained store/data has 1,050 products, 21x50 depts, 290 groups, 1,843 SKUs, no DLT-101..200", () => {
  assert.equal(products.length, 1050);
  assert.equal(departments.length, 21);
  assert.equal(new Set(products.map((p) => p.id)).size, 1050);
  assert.equal(new Set(products.map((p) => p.slug)).size, 1050);
  assert.equal(new Set(products.map((p) => p.image)).size, 1050);

  const reserved = products.filter((p) => {
    const n = Number(p.id.slice(4));
    return n >= 101 && n <= 200;
  });
  assert.equal(reserved.length, 0);

  const skus = products.flatMap((p) => p.variants.map((v) => v.sku));
  assert.equal(skus.length, 1843);
  assert.equal(new Set(skus).size, 1843);

  const groups = new Set(products.map((p) => `${p.category}::${p.subcategory}`));
  assert.equal(groups.size, coverage.groups);

  for (const d of departments) {
    assert.equal(products.filter((p) => p.category === d.key).length, 50);
  }
});

test("Every local WebP inside store/public/products matches SHA-256 and magic bytes", () => {
  assert.equal(photos.length, 1050);
  assert.equal(new Set(photos.map((x) => x.sha256)).size, 1050);
  const byId = new Map(photos.map((s) => [s.id, s]));

  for (const p of products) {
    const src = byId.get(p.id);
    assert(src, `Missing source for ${p.id}`);
    assert.equal(src.image, p.image);
    const buf = fs.readFileSync(path.join(root, "public", p.image));
    assert.equal(buf.toString("ascii", 8, 12), "WEBP");
    const hash = crypto.createHash("sha256").update(buf).digest("hex");
    assert.equal(hash, src.sha256, `Hash mismatch for ${p.id}`);
  }
});
