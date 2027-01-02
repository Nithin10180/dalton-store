import type { Product } from "./types";

export interface EnrichedSpecRow {
  label: string;
  value: string;
  isDemoIllustrative: boolean;
}

/**
 * Produces honest, category-appropriate specification rows without inventing real
 * manufacturer claims or modifying the canonical `data/products.json` SHA-256 baseline.
 * Derived catalogue metadata is marked verified; generic placeholder specs are clearly
 * labelled as illustrative demo data.
 */
export function getEnrichedSpecs(product: Product): EnrichedSpecRow[] {
  const rows: EnrichedSpecRow[] = [
    { label: "Catalogue ID", value: product.id, isDemoIllustrative: false },
    { label: "Department", value: product.category, isDemoIllustrative: false },
    { label: "Category Group", value: product.subcategory, isDemoIllustrative: false },
    { label: "Brand (demo label)", value: product.brand, isDemoIllustrative: true },
    { label: "Intended Shopper", value: product.audience, isDemoIllustrative: false },
  ];

  if (product.optionName && product.variants.length > 0) {
    rows.push({
      label: `Available ${product.optionName}`,
      value: product.variants.map((v) => v.label).join(", "),
      isDemoIllustrative: false,
    });
  }

  // Parse existing product.specs while flagging illustrative copy honestly
  for (const raw of product.specs) {
    const colon = raw.indexOf(":");
    if (colon > 0 && colon < 34) {
      rows.push({
        label: raw.slice(0, colon).trim(),
        value: raw.slice(colon + 1).trim(),
        isDemoIllustrative: true,
      });
    } else if (raw.trim()) {
      rows.push({
        label: "Note",
        value: raw.trim(),
        isDemoIllustrative: true,
      });
    }
  }

  // Category-specific illustrative structural guidance (clearly marked demo-only)
  const dept = product.category.toLowerCase();
  const sub = product.subcategory.toLowerCase();

  if (sub.includes("laptop")) {
    rows.push(
      { label: "Form Factor", value: "Portable notebook (demo placeholder — confirm exact hardware before live listing)", isDemoIllustrative: true },
      { label: "Warranty Info", value: "Not verified — demo catalogue item", isDemoIllustrative: true }
    );
  } else if (sub.includes("smartphone") || dept.includes("electronics")) {
    rows.push(
      { label: "Connectivity", value: "Wireless / USB (illustrative demo attribute)", isDemoIllustrative: true },
      { label: "Box Contents", value: "Product unit & sample accessories (demo)", isDemoIllustrative: true }
    );
  } else if (dept.includes("audio")) {
    rows.push(
      { label: "Acoustic Style", value: sub.includes("earbud") ? "In-ear compact form" : "Over-ear / wireless listening", isDemoIllustrative: true },
      { label: "Audio Driver / Codec", value: "Not provided (no invented hardware claims)", isDemoIllustrative: false }
    );
  } else if (dept.includes("fashion") || dept.includes("kids") || dept.includes("innerwear")) {
    rows.push(
      { label: "Fit & Care", value: "Check size guide; illustrative demo garment", isDemoIllustrative: true },
      { label: "Material Composition", value: "Not verified (demo listing)", isDemoIllustrative: false }
    );
  } else if (dept.includes("footwear")) {
    rows.push(
      { label: "Sizing Standard", value: "UK / India sizing (refer to size chart)", isDemoIllustrative: false },
      { label: "Sole & Upper", value: "Illustrative demo footwear specification", isDemoIllustrative: true }
    );
  } else if (dept.includes("sports")) {
    rows.push(
      { label: "Activity Focus", value: product.subcategory, isDemoIllustrative: false },
      { label: "Use Environment", value: "Indoor / outdoor everyday fitness (demo)", isDemoIllustrative: true }
    );
  } else if (dept.includes("home") || dept.includes("appliances") || dept.includes("living")) {
    rows.push(
      { label: "Care Instructions", value: "Refer to item label; illustrative demo item", isDemoIllustrative: true },
      { label: "Power / Dimensions", value: "Not provided (demo listing)", isDemoIllustrative: false }
    );
  } else if (dept.includes("grocery")) {
    rows.push(
      { label: "Expiry / Shelf Life", value: "Not applicable — demo item only", isDemoIllustrative: false },
      { label: "Allergen Notice", value: "Sample listing; verify real labels on physical goods", isDemoIllustrative: true }
    );
  } else if (dept.includes("books") || dept.includes("stationery")) {
    rows.push(
      { label: "Format", value: product.subcategory, isDemoIllustrative: false },
      { label: "ISBN / Edition", value: "Not provided (demo listing)", isDemoIllustrative: false }
    );
  } else {
    rows.push({
      label: "Specification Source",
      value: "Illustrative demo listing — no manufacturer specs claimed",
      isDemoIllustrative: true,
    });
  }

  return rows;
}
