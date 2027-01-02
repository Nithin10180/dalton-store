import type { Metadata, Viewport } from "next";
import "./globals.css";
import { getCatalogue } from "@/lib/catalogue";
import { getRuntimeConfig } from "@/lib/config";
import { StoreProvider, type CatalogIndexItem } from "@/components/StoreProvider";
import { AuthProvider } from "@/components/AuthProvider";
import { LanguageProvider } from "@/components/LanguageProvider";
import { Header, type NavDepartment } from "@/components/Header";
import { MobileBottomNav } from "@/components/MobileBottomNav";
import { Footer } from "@/components/Footer";
import { PinModal } from "@/components/PinModal";
import { VariantModal } from "@/components/VariantModal";
import { ToastHost } from "@/components/ToastHost";
import { CommandPalette } from "@/components/CommandPalette";
import { MiniCartDrawer } from "@/components/MiniCartDrawer";
import { CompareTray } from "@/components/CompareTray";
import { LazyShellWidgets } from "@/components/LazyShellWidgets";

export const metadata: Metadata = {
  title: {
    default: "DALTON — Everyday finds",
    template: "%s | DALTON",
  },
  description:
    "A mobile-first Indian e-commerce demo with 1,050 products across 21 departments, budget shopping, editable bundles, coupon recommendations, order history and simulated checkout.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffda24",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cat = getCatalogue();
  const cfg = getRuntimeConfig();

  const navDepartments: NavDepartment[] = cat.departments.map((d) => ({
    ...d,
    coverImage: cat.productById.get(d.coverId)?.image ?? "/products/fashion/t-shirts/t-shirt-dlt-032.webp",
  }));

  // Compact client index so cart, compare, kit, reorder, and variant modals stay instant offline
  const catalogIndex: CatalogIndexItem[] = cat.products.map((p) => ({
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
    <html lang="en-IN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem("dalton.theme")==="dark"){document.documentElement.classList.add("dalton-dark")}}catch(e){}`,
          }}
        />
      </head>
      <body>
        <LanguageProvider>
          <StoreProvider catalogIndex={catalogIndex} paymentMode={cfg.mode}>
            <AuthProvider>
              <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-xl focus:bg-[#ffda24] focus:px-4 focus:py-2 focus:text-sm focus:font-extrabold focus:text-[#191a16]"
              >
                Skip to main content
              </a>
              <Header departments={navDepartments} />
              <main
                id="main-content"
                className="mx-auto min-h-[65dvh] max-w-[1600px] px-3 pb-28 pt-3 sm:px-5 lg:px-6 lg:pb-20 lg:pt-5"
              >
                {children}
              </main>
              <Footer />
              <MobileBottomNav />
              <CompareTray />
              <LazyShellWidgets />
              <MiniCartDrawer />
              <CommandPalette departments={navDepartments} />
              <PinModal />
              <VariantModal />
              <ToastHost />
            </AuthProvider>
          </StoreProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
