import { getCatalogue } from "@/lib/catalogue";
import { HomeClient } from "@/components/HomeClient";
import { HERO_CAMPAIGN_IDS } from "@/lib/pricing";
import type { CatalogIndexItem } from "@/components/StoreProvider";
import type { NavDepartment } from "@/components/Header";

function toIndexItem(p: ReturnType<typeof getCatalogue>["products"][number]): CatalogIndexItem {
  return {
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
  };
}

export default function HomePage() {
  const cat = getCatalogue();

  const sorted = [...cat.products].sort(
    (a, b) =>
      (cat.featuredOrderMap.get(a.id) ?? 99999) -
      (cat.featuredOrderMap.get(b.id) ?? 99999)
  );

  // Send top 120 featured items initially for fast home payload while keeping /search full 1,050
  const featuredProducts = sorted.slice(0, 120).map(toIndexItem);
  const heroProducts = HERO_CAMPAIGN_IDS.map((id) => cat.productById.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map(toIndexItem);

  const departments: NavDepartment[] = cat.departments.map((d) => ({
    ...d,
    coverImage:
      cat.productById.get(d.coverId)?.image ??
      "/products/fashion/t-shirts/t-shirt-dlt-032.webp",
  }));

  return (
    <HomeClient
      featuredProducts={featuredProducts}
      heroProducts={heroProducts}
      departments={departments}
    />
  );
}
