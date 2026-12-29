import Link from "next/link";
import { notFound } from "next/navigation";
import { findGroupBySlug, getCatalogue, groupToSlug } from "@/lib/catalogue";
import { searchProducts } from "@/lib/search";
import { CatalogBrowser } from "@/components/CatalogBrowser";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export default async function DepartmentGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; group: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug, group: groupParam } = await params;
  const sp = await searchParams;
  const pick = (k: string) => (typeof sp[k] === "string" ? sp[k] : undefined);

  const cat = getCatalogue();
  const dept = cat.departmentBySlug.get(slug);
  if (!dept) notFound();

  const groupName = findGroupBySlug(dept, groupParam);
  if (!groupName) notFound();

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
      subcategory: groupName,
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

  const groupProducts = cat.products.filter(
    (p) => p.category === dept.key && p.subcategory === groupName
  );
  const availableBrands = [...new Set(groupProducts.map((p) => p.brand))].sort();
  const availableSizes = [
    ...new Set(
      groupProducts.flatMap((p) => (p.optionName ? p.variants.map((v) => v.label) : []))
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
        /{" "}
        <Link href={`/category/${dept.slug}`} className="hover:underline">
          {dept.display}
        </Link>{" "}
        / <span className="text-[#191a16]">{groupName}</span>
      </nav>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {Object.entries(dept.groups).map(([name, count]) => (
          <Link
            key={name}
            href={`/category/${dept.slug}/${groupToSlug(name)}`}
            className={`shrink-0 whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold ${
              name === groupName
                ? "border-[#191a16] bg-[#ffda24] text-[#191a16]"
                : "border-[#e5e6e1] bg-white hover:border-[#191a16]"
            }`}
          >
            {name} ({count})
          </Link>
        ))}
      </div>

      <CatalogBrowser
        title={groupName}
        subtitle={`In ${dept.display}`}
        items={items}
        total={result.total}
        departments={cat.departments}
        availableGroups={[]}
        availableBrands={availableBrands}
        availableSizes={availableSizes}
        activeFilters={{
          dept: dept.slug,
          group: groupName,
          audience,
          brand,
          size,
          minPrice,
          maxPrice,
          minDiscount,
          inStock,
          sort,
        }}
        basePath={`/category/${dept.slug}/${groupParam}`}
        relaxationSuggestions={result.relaxationSuggestions}
        relatedAlternatives={result.relatedAlternatives}
      />
    </div>
  );
}
