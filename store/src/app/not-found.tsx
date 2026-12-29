import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto my-12 max-w-lg rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
      <p className="text-xs font-extrabold uppercase tracking-widest text-[#5c5f58]">
        404 • Not found
      </p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-tight">
        We couldn’t find that page
      </h1>
      <p className="mt-2 text-sm text-[#5c5f58]">
        Check the link or search across all 1,050 verified DALTON products.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-5 text-sm font-extrabold text-[#191a16]"
        >
          Back home
        </Link>
        <Link
          href="/search"
          className="inline-flex min-h-[44px] items-center rounded-xl border border-[#191a16] bg-white px-5 text-sm font-extrabold"
        >
          Search products
        </Link>
      </div>
    </div>
  );
}
