import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { getVerifiedSession } from "@/lib/auth";
import { getCatalogue } from "@/lib/catalogue";
import { getRuntimeConfig } from "@/lib/config";
import { AdminClient } from "@/components/AdminClient";
import type { CatalogIndexItem } from "@/components/StoreProvider";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const cfg = getRuntimeConfig();

  // When connected Supabase Auth is configured, enforce server-side session + role verification!
  if (cfg.storageMode === "supabase") {
    const session = await getVerifiedSession();
    if (!session) {
      redirect("/admin/login");
    }
    if (session.role !== "admin") {
      return (
        <div className="mx-auto my-10 max-w-lg rounded-3xl border border-[#e5a8ab] bg-[#fff4f4] p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-[#9c3036]" />
          <h1 className="mt-3 text-2xl font-extrabold text-[#9c3036]">
            403 — Admin access denied
          </h1>
          <p className="mt-2 text-sm text-[#5c2c2f]">
            Your verified account currently holds the <strong>customer</strong> role. Admin
            privileges require an owner-granted entry in{" "}
            <code className="font-mono">public.user_roles</code>. Demo users can never access
            connected admin tools.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[#191a16] px-5 text-sm font-extrabold text-white"
            >
              Back to storefront
            </Link>
            <Link
              href="/admin/login"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-[#191a16] bg-white px-5 text-sm font-extrabold"
            >
              Switch account
            </Link>
          </div>
        </div>
      );
    }
  }

  const cat = getCatalogue();
  const products: CatalogIndexItem[] = cat.products.map((p) => ({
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
    <AdminClient
      coverage={cat.coverage}
      departments={cat.departments}
      concepts={cat.approvedConcepts}
      products={products}
    />
  );
}
