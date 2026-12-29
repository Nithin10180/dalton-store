import "server-only";
import fs from "node:fs";
import path from "node:path";
import { FEATURED_LEAD_IDS } from "./pricing";
import type {
  ApprovedConcept,
  CoverageSummary,
  Department,
  PhotoSource,
  Product,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");

interface CatalogueCache {
  products: Product[];
  productById: Map<string, Product>;
  productBySlug: Map<string, Product>;
  productBySku: Map<string, { product: Product; skuIndex: number }>;
  departments: Department[];
  departmentByKey: Map<string, Department>;
  departmentBySlug: Map<string, Department>;
  photoSources: PhotoSource[];
  photoSourceById: Map<string, PhotoSource>;
  coverage: CoverageSummary;
  approvedConcepts: ApprovedConcept[];
  featuredOrderMap: Map<string, number>;
  allBrands: string[];
  allSizes: string[];
}

let cached: CatalogueCache | null = null;

function readJson<T>(filename: string): T {
  const fullPath = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(fullPath, "utf8")) as T;
}

export function getCatalogue(): CatalogueCache {
  if (cached) return cached;

  const products = readJson<Product[]>("products.json");
  const departments = readJson<Department[]>("departments.json");
  const photoSources = readJson<PhotoSource[]>("photo-sources.json");
  const coverage = readJson<CoverageSummary>("coverage.json");
  const conceptsRaw = readJson<
    ApprovedConcept[] | { products: ApprovedConcept[] }
  >("approved-concepts.json");
  const approvedConcepts = Array.isArray(conceptsRaw)
    ? conceptsRaw
    : conceptsRaw.products ?? [];

  const productById = new Map<string, Product>();
  const productBySlug = new Map<string, Product>();
  const productBySku = new Map<string, { product: Product; skuIndex: number }>();
  const brandSet = new Set<string>();
  const sizeSet = new Set<string>();

  for (const p of products) {
    productById.set(p.id, p);
    productBySlug.set(p.slug, p);
    brandSet.add(p.brand);
    p.variants.forEach((v, idx) => {
      productBySku.set(v.sku, { product: p, skuIndex: idx });
      if (p.optionName) sizeSet.add(v.label);
    });
  }

  const departmentByKey = new Map(departments.map((d) => [d.key, d]));
  const departmentBySlug = new Map(departments.map((d) => [d.slug, d]));
  const photoSourceById = new Map(photoSources.map((s) => [s.id, s]));

  const featuredOrderMap = new Map<string, number>();
  let idx = 0;
  for (const id of FEATURED_LEAD_IDS) {
    if (!featuredOrderMap.has(id)) featuredOrderMap.set(id, idx++);
  }
  for (const p of products) {
    if (!featuredOrderMap.has(p.id)) featuredOrderMap.set(p.id, idx++);
  }

  cached = {
    products,
    productById,
    productBySlug,
    productBySku,
    departments,
    departmentByKey,
    departmentBySlug,
    photoSources,
    photoSourceById,
    coverage,
    approvedConcepts,
    featuredOrderMap,
    allBrands: [...brandSet].sort((a, b) => a.localeCompare(b)),
    allSizes: [...sizeSet].sort((a, b) => a.localeCompare(b)),
  };
  return cached;
}

export function findProduct(slugOrId: string): Product | null {
  const cat = getCatalogue();
  return (
    cat.productBySlug.get(slugOrId) ??
    cat.productById.get(slugOrId.toUpperCase()) ??
    null
  );
}

export function groupToSlug(group: string): string {
  return group
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function findGroupBySlug(dept: Department, groupSlug: string): string | null {
  for (const groupName of Object.keys(dept.groups)) {
    if (groupToSlug(groupName) === groupSlug) return groupName;
  }
  return null;
}
