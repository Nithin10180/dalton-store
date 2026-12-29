import { NextResponse } from "next/server";
import { getCatalogue } from "@/lib/catalogue";
import { getSearchSuggestions, searchProducts } from "@/lib/search";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") ?? "search";
  const q = searchParams.get("q") ?? "";
  const cat = getCatalogue();

  if (mode === "suggest") {
    const suggestions = getSearchSuggestions(cat.products, cat.departments, q, 8);
    return NextResponse.json({ suggestions });
  }

  const minPrice = searchParams.get("minPrice");
  const maxPrice = searchParams.get("maxPrice");
  const minDiscount = searchParams.get("minDiscount");
  const offset = Math.max(0, Number(searchParams.get("offset") ?? 0) || 0);
  const limit = Math.min(48, Math.max(1, Number(searchParams.get("limit") ?? 24) || 24));
  const sortRaw = searchParams.get("sort");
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
      query: q,
      department: searchParams.get("dept") ?? undefined,
      subcategory: searchParams.get("group") ?? undefined,
      audience: searchParams.get("audience") ?? undefined,
      brand: searchParams.get("brand") ?? undefined,
      collection: searchParams.get("collection") ?? undefined,
      size: searchParams.get("size") ?? undefined,
      minPricePaise: minPrice ? Number(minPrice) * 100 : undefined,
      maxPricePaise: maxPrice ? Number(maxPrice) * 100 : undefined,
      minDiscount: minDiscount ? Number(minDiscount) : undefined,
      inStockOnly: searchParams.get("inStock") === "true",
      sort,
    },
    cat.featuredOrderMap
  );

  return NextResponse.json({
    total: result.total,
    offset,
    limit,
    extractedMaxPricePaise: result.extractedMaxPricePaise,
    correctedQuery: result.correctedQuery,
    relaxationSuggestions: result.relaxationSuggestions,
    relatedAlternatives: result.relatedAlternatives,
    items: result.items.slice(offset, offset + limit),
  });
}
