import { getCatalogue } from "@/lib/catalogue";
import { ProductCard } from "@/components/ProductCard";

export default function ArchiveCollectionPage() {
  const cat = getCatalogue();
  const archiveItems = cat.products.filter((p) => p.collection === "Archive");

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-[#f6f6f3] p-6 sm:p-8">
        <span className="inline-block rounded-md bg-[#191a16] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
          Historical archive
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight">
          Archive Collection ({archiveItems.length})
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-[#5c5f58]">
          Museum and historical apparel examples retained strictly as illustrative demo records.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {archiveItems.map((p) => (
          <ProductCard
            key={p.id}
            product={{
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
            }}
          />
        ))}
      </div>
    </div>
  );
}
