import { NextResponse } from "next/server";
import { getCatalogue } from "@/lib/catalogue";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const cat = getCatalogue();
  const product = cat.productById.get(id.toUpperCase()) ?? cat.productBySlug.get(id);
  if (!product) {
    return NextResponse.json({ error: "Product not found." }, { status: 404 });
  }
  const photoSource = cat.photoSourceById.get(product.id) ?? null;
  return NextResponse.json({ product, photoSource });
}
