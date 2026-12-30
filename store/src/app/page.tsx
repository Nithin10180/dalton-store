import { getCatalogue } from "@/lib/catalogue";
import { discountPercent } from "@/lib/currency";
import { HERO_CAMPAIGN_IDS, isSensitiveProduct } from "@/lib/pricing";
import { HomeClient, type HomeShelves } from "@/components/HomeClient";
import type { CatalogIndexItem } from "@/components/StoreProvider";
import type { NavDepartment } from "@/components/Header";
import type { Product } from "@/lib/types";

function toIndexItem(p: Product): CatalogIndexItem {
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

  // Keep sensitive items out of public homepage shelves
  const publicProducts = cat.products.filter((p) => !isSensitiveProduct(p));

  const sortedFeatured = [...cat.products].sort(
    (a, b) =>
      (cat.featuredOrderMap.get(a.id) ?? 99999) -
      (cat.featuredOrderMap.get(b.id) ?? 99999)
  );
  const featuredProducts = sortedFeatured.slice(0, 96).map(toIndexItem);
  const heroProducts = HERO_CAMPAIGN_IDS.map((id) => cat.productById.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map(toIndexItem);

  // Track picked IDs so shelves minimize repetition across the homepage
  const used = new Set<string>(featuredProducts.slice(0, 24).map((p) => p.id));
  const pick = (pool: Product[], limit: number): CatalogIndexItem[] => {
    const fresh = pool.filter((p) => !used.has(p.id));
    const chosen = fresh.length >= limit ? fresh.slice(0, limit) : pool.slice(0, limit);
    for (const item of chosen) used.add(item.id);
    return chosen.map(toIndexItem);
  };

  const byDiscount = [...publicProducts].sort(
    (a, b) =>
      discountPercent(b.mrpPaise, b.pricePaise) -
      discountPercent(a.mrpPaise, a.pricePaise)
  );

  const shelves: HomeShelves = {
    todaysDeals: pick(byDiscount, 8),
    under499: pick(
      publicProducts.filter((p) => p.pricePaise <= 49900),
      8
    ),
    under999: pick(
      publicProducts.filter((p) => p.pricePaise > 49900 && p.pricePaise <= 99900),
      8
    ),
    under1999: pick(
      publicProducts.filter((p) => p.pricePaise > 99900 && p.pricePaise <= 199900),
      8
    ),
    bestDiscounts: pick(byDiscount, 8),
    electronicsZone: pick(
      publicProducts.filter((p) =>
        ["Electronics", "Computers", "Audio", "Mobile & computing"].includes(p.category)
      ),
      8
    ),
    mensFashion: pick(
      publicProducts.filter(
        (p) => p.category === "Fashion" && ["Men", "Unisex"].includes(p.audience)
      ),
      8
    ),
    womensFashion: pick(
      publicProducts.filter(
        (p) => p.category === "Fashion" && ["Women", "Unisex"].includes(p.audience)
      ),
      8
    ),
    kidsCollection: pick(
      publicProducts.filter((p) => p.category === "Kids"),
      8
    ),
    sportsEssentials: pick(
      publicProducts.filter((p) => p.category === "Sports"),
      8
    ),
    marvelCollection: cat.products
      .filter((p) => p.collection === "Marvel")
      .map(toIndexItem),
    gamingZone: pick(
      publicProducts.filter((p) => p.category === "Entertainment"),
      8
    ),
    homeEssentials: pick(
      publicProducts.filter((p) =>
        ["Home & living", "Home & Desk", "Home appliances"].includes(p.category)
      ),
      8
    ),
    recommendedForYou: pick(
      publicProducts.filter((p) =>
        ["Books & stationery", "Pet supplies", "Travel & auto", "Grocery", "Family & play", "Tools & office"].includes(
          p.category
        )
      ),
      10
    ),
  };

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
      shelves={shelves}
    />
  );
}
