import Link from "next/link";
import { getCatalogue } from "@/lib/catalogue";
import { ProductCard } from "@/components/ProductCard";

export default function MarvelCollectionPage() {
  const cat = getCatalogue();
  const availableMarvel = cat.products.filter(
    (p) => p.collection === "Marvel"
  );
  const plannedMarvel = cat.approvedConcepts.filter(
    (c) => c.collection === "Marvel"
  );

  return (
    <div className="space-y-8">
      <div className="rounded-3xl bg-[#191a16] p-6 text-white sm:p-8">
        <span className="inline-block rounded-md bg-[#ffda24] px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider text-[#191a16]">
          Collection edit
        </span>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Marvel Collection
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-white/80">
          Verified available stock currently features Spider-Man bedding. Proposed Marvel
          graphic T-shirts, hoodies, sneakers, and clogs remain unpublished ideas in the
          sourcing roadmap and are never substituted with unrelated items.
        </p>
      </div>

      <section>
        <h2 className="text-xl font-extrabold tracking-tight">
          Available Marvel items ({availableMarvel.length})
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {availableMarvel.map((p) => (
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
              eager
            />
          ))}
        </div>
      </section>

      <section className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold">
              Collection roadmap — planned only ({plannedMarvel.length})
            </h2>
            <p className="text-xs text-[#5c5f58]">
              These reserved concepts (DLT-101 to DLT-200) have no verified photo or stock yet
              and cannot be purchased.
            </p>
          </div>
          <Link
            href="/collections/drops"
            className="rounded-xl border border-[#191a16] bg-[#ffda24] px-4 py-2 text-xs font-extrabold text-[#191a16]"
          >
            Vote on Anime &amp; Marvel drops
          </Link>
          <Link
            href="/admin#concepts"
            className="rounded-xl border border-[#191a16] bg-white px-4 py-2 text-xs font-extrabold hover:bg-[#fff9dd]"
          >
            View in admin queue
          </Link>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {plannedMarvel.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-dashed border-[#cfd1ca] bg-white p-3.5"
            >
              <div className="flex items-center justify-between text-[11px] font-bold text-[#5c5f58]">
                <span>{c.id}</span>
                <span className="rounded bg-[#f6f6f3] px-2 py-0.5">Not stocked</span>
              </div>
              <p className="mt-1 text-sm font-extrabold text-[#191a16]">{c.name}</p>
              <p className="mt-0.5 text-xs text-[#5c5f58]">
                {c.department} · {c.type} · {c.audience}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
