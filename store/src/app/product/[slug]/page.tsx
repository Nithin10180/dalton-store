import { notFound } from "next/navigation";
import { findProduct, getCatalogue } from "@/lib/catalogue";
import { getRelatedProducts } from "@/lib/search";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cat = getCatalogue();
  const product = findProduct(slug);
  if (!product) notFound();

  const dept = cat.departmentByKey.get(product.category);
  const photoSource = cat.photoSourceById.get(product.id) ?? null;
  const related = getRelatedProducts(product, cat.products, 5).map(
    ({ product: rp, reason }) => ({
      reason,
      product: {
        id: rp.id,
        slug: rp.slug,
        title: rp.title,
        category: rp.category,
        subcategory: rp.subcategory,
        brand: rp.brand,
        audience: rp.audience,
        pricePaise: rp.pricePaise,
        mrpPaise: rp.mrpPaise,
        image: rp.image,
        imageAlt: rp.imageAlt,
        width: rp.width,
        height: rp.height,
        optionName: rp.optionName,
        variants: rp.variants,
      },
    })
  );

  return (
    <ProductDetailClient
      product={product}
      photoSource={photoSource}
      deptSlug={dept?.slug ?? "fashion"}
      deptDisplay={dept?.display ?? product.category}
      related={related}
    />
  );
}
