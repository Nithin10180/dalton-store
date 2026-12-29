import Link from "next/link";
import { notFound } from "next/navigation";
import { getCatalogue, groupToSlug } from "@/lib/catalogue";
import { searchProducts } from "@/lib/search";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export default async function DepartmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);

  const cat = getCatalogue();
  const dept = cat.departmentBySlug.get(slug);
  if (!dept) notFound();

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

  const result = searchProducts(
    cat.products,
    cat.departments,
    {
      department: dept.key,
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

  const deptProducts = cat.products.filter((p) => p.category === dept.key);
  const deptBrands = [...new Set(deptProducts.map((p) => p.brand))].sort();
  const deptSizes = [
    ...new Set(
      deptProducts.flatMap((p) => (p.optionName ? p.variants.map((v) => v.label) : []))
    ),
  ].sort();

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

  return (
    <div className="space-y-4">
      <nav aria-label="Breadcrumb" className="text-xs font-semibold text-[#5c5f58]">
        <Link href="/" className="hover:underline">
          Home
        </Link>{" "}
        / <span className="text-[#191a16]">{dept.display}</span>
      </nav>

      {/* Subcategory link pills */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {Object.entries(dept.groups).map(([name, count]) => (
          <Link
            key={name}
            href={`/category/${dept.slug}/${groupToSlug(name)}`}
            className="shrink-0 whitespace-nowrap rounded-full border border-[#e5e6e1] bg-white px-3 py-1.5 text-xs font-bold hover:border-[#191a16] hover:bg-[#fff9dd]"
          >
            {name} <span className="text-[#666962]">({count})</span>
          </Link>
        ))}
      </div>

      <CatalogBrowser
        title={dept.display}
        subtitle={`${dept.demoProducts} demo products across ${Object.keys(dept.groups).length} stocked groups`}
        items={items}
        total={result.total}
        departments={cat.departments}
        availableGroups={Object.keys(dept.groups).sort()}
        availableBrands={deptBrands}
        availableSizes={deptSizes}
        activeFilters={{
          dept: dept.slug,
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
        basePath={`/category/${dept.slug}`}
        relaxationSuggestions={result.relaxationSuggestions}
        relatedAlternatives={result.relatedAlternatives}
      />
    </div>
  );
}
