import { getCatalogue } from "@/lib/catalogue";
import { searchProducts } from "@/lib/search";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (k: string) => {
    const val = sp[k];
    return typeof val === "string" ? val : undefined;
  };

  const q = pick("q") ?? "";
  const dept = pick("dept");
  const group = pick("group");
  const audience = pick("audience");
  const brand = pick("brand");
  const size = pick("size");
  const minPrice = pick("minPrice");
  const maxPrice = pick("maxPrice");
  const minDiscount = pick("minDiscount");
  const inStock = pick("inStock") === "true";
  const sortRaw = pick("sort");
  const sort =
    sortRaw === "price_asc" ||
    sortRaw === "price_desc" ||
    sortRaw === "discount" ||
    sortRaw === "featured" ||
    sortRaw === "relevance"
      ? sortRaw
      : undefined;

  const cat = getCatalogue();
  const result = searchProducts(
    cat.products,
    cat.departments,
    {
      query: q,
      department: dept,
      subcategory: group,
      audience,
      brand,
      size,
      minPricePaise: minPrice ? Number(minPrice) * 100 : undefined,
      maxPricePaise: maxPrice ? Number(maxPrice) * 100 : undefined,
      minDiscount: minDiscount ? Number(minDiscount) : undefined,
      inStockOnly: inStock,
      sort,
    },
    cat.featuredOrderMap
  );

  const selectedDeptObj = dept ? cat.departmentBySlug.get(dept) : undefined;
  const availableGroups = selectedDeptObj
    ? Object.keys(selectedDeptObj.groups).sort()
    : [...new Set(cat.products.map((p) => p.subcategory))].sort();

  const items: CatalogIndexItem[] = result.items.map((p) => ({
    id: p.id,
    slug: p.slug,
    title: p.title,
    category: p.category,
    subcategory: p.subcategory,
    brand: p.brand,
    audience: p.audience,
    pricePaise: p.pricePaise,
    mrpPaise: p.mrpPaise,
    image: p.image,
    imageAlt: p.imageAlt,
    width: p.width,
    height: p.height,
    optionName: p.optionName,
    variants: p.variants,
  }));

  const title = q
    ? `Results for “${q}”`
    : audience
      ? `${audience} picks`
      : selectedDeptObj
        ? selectedDeptObj.display
        : "All products";

  return (
    <CatalogBrowser
      title={title}
      subtitle={
        result.extractedMaxPricePaise
          ? `Budget filter applied: under ₹${Math.round(result.extractedMaxPricePaise / 100).toLocaleString("en-IN")}`
          : "Filter across all 1,050 verified demo products"
      }
      items={items}
      total={result.total}
      departments={cat.departments}
      availableGroups={availableGroups}
      availableBrands={cat.allBrands}
      availableSizes={cat.allSizes}
      activeFilters={{
        q: q || undefined,
        dept,
        group,
        audience,
        brand,
        size,
        minPrice,
        maxPrice,
        minDiscount,
        inStock,
        sort,
      }}
      basePath="/search"
      correctedQuery={result.correctedQuery}
      relaxationSuggestions={result.relaxationSuggestions}
      relatedAlternatives={result.relatedAlternatives}
    />
  );
}
