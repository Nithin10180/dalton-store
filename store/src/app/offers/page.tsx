import { getCatalogue } from "@/lib/catalogue";
import { OffersClient } from "@/components/OffersClient";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const initialKitId = typeof sp.kit === "string" ? sp.kit : undefined;
  const cat = getCatalogue();

  const allProducts: CatalogIndexItem[] = cat.products.map((p) => ({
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
    <OffersClient
      departments={cat.departments}
      initialKitId={initialKitId}
      allProducts={allProducts}
    />
  );
}
