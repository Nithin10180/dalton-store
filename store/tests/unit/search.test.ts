import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { searchProducts } from "../../src/lib/search";
import type { Department, Product } from "../../src/lib/types";

const root = path.resolve(process.cwd());
const products = JSON.parse(
  fs.readFileSync(path.join(root, "data", "products.json"), "utf8")
) as Product[];
const departments = JSON.parse(
  fs.readFileSync(path.join(root, "data", "departments.json"), "utf8")
) as Department[];

test("Exact shirt search excludes T-shirts", () => {
  const res = searchProducts(products, departments, { query: "shirt" });
  assert(res.total > 0);
  assert(res.items.every((p) => p.subcategory === "Shirts"));
  assert(!res.items.some((p) => p.id === "DLT-032"));
});

test("T-shirt aliases normalize consistently", () => {
  const a = searchProducts(products, departments, { query: "t-shirt" });
  const b = searchProducts(products, departments, { query: "tshirt" });
  const c = searchProducts(products, departments, { query: "tee" });
  assert.equal(a.total, b.total);
  assert.equal(b.total, c.total);
  assert(a.items.some((p) => p.id === "DLT-032"));
});

test("Whole-word audience tokens ensure Men never matches Women", () => {
  const womenRes = searchProducts(products, departments, {
    query: "women black t-shirt",
  });
  assert(womenRes.items.every((p) => ["Women", "Unisex"].includes(p.audience)));
  const menRes = searchProducts(products, departments, {
    query: "men",
  });
  assert(menRes.items.every((p) => ["Men", "Unisex"].includes(p.audience)));
  assert(!menRes.items.some((p) => p.audience === "Women"));
});

test("Typo normalization handles crocks, tourser, keybord, hedphones, and inline budget", () => {
  const crocsRes = searchProducts(products, departments, { query: "crocks" });
  assert(crocsRes.items.some((p) => p.brand === "Crocs"));
  assert.equal(crocsRes.items[0]?.brand, "Crocs");

  const trouserRes = searchProducts(products, departments, { query: "tourser" });
  assert(trouserRes.items.some((p) => p.id === "DLT-038"));

  const kbRes = searchProducts(products, departments, { query: "keybord" });
  assert(kbRes.items.some((p) => p.id === "DLT-014"));

  const hpRes = searchProducts(products, departments, { query: "hedphones" });
  assert(hpRes.items.some((p) => p.id === "DLT-001"));

  const laptopRes = searchProducts(products, departments, {
    query: "laptop under 50000",
  });
  assert.equal(laptopRes.extractedMaxPricePaise, 5000000);
  assert(laptopRes.items.every((p) => p.pricePaise <= 5000000));
  assert(laptopRes.items.some((p) => p.id === "DLT-008"));
});

test("Exact product ID search ranks DLT-032 first; unpublished DLT-101 absent", () => {
  const dlt032 = searchProducts(products, departments, { query: "DLT-032" });
  assert.equal(dlt032.items[0]?.id, "DLT-032");
  const dlt101 = searchProducts(products, departments, { query: "DLT-101" });
  assert.equal(dlt101.total, 0);
});
