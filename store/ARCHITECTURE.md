# DALTON Architecture Notes (V3)

## Directory Layout (`store/`)
- `src/app/` — 44 Next.js 15 App Router routes (`/` storefront, `/categories`, `/search`, `/product/[slug]`, `/cart`, `/checkout`, `/orders/[id]`, `/saved`, `/compare`, `/offers`, `/smart-budget`, `/complete-your-look`, `/gift-finder`, `/notifications`, `/account`, `/account/login`, `/account/register`, `/account/forgot-password`, `/account/reset-password`, `/account/security`, `/account/addresses`, `/admin`, `/admin/login`, `/help`, `/credits`, `/collections/marvel`, `/collections/archive`, plus `/api/*` and `/auth/*`).
- `src/middleware.ts` — Supabase SSR session cookie refresh (zero overhead when Supabase env vars are absent).
- `src/components/` — Reusable UI shell including `StoreProvider`, `AuthProvider` (dynamic `@supabase/ssr` import), `Header`, `HeaderAccountMenu`, `CategoryRail`, `FeaturedCampaign`, `ProductCard`, `ProductDetailClient`, `CouponUnlockMeter`, `CommandPalette`, `MiniCartDrawer`, `CompareTray`, `LazyShellWidgets` (`DaltonAssist`, `VisualSearchModal`), `AuthShell`, `BrandMark` (`Dragonite-Pixel-48.gif`), `ThemeToggle`, and `AdminClient`.
- `src/lib/` — Pure integer-paise pricing & coupons (`pricing.ts`), Indian currency/range/size search (`search.ts`), `auth.ts` / `auth-ui.ts`, `config.ts`, `razorpay.ts`, `rewards.ts`, `specs.ts`, `smart-budget.ts`, `dalton-assist.ts`, `recommendations.ts`, `serviceability.ts`, `phone.ts`, and `supabase/` clients.
- `supabase/` — Additive SQL migrations `0001`–`0006` (39 RLS-enabled tables), `ADMIN-SETUP.md`, and 9 branded HTML email templates (`email-templates/`).
- `public/` — 1,050 verified WebP packshots (`public/products/`), `Plus Jakarta Sans` font, and `public/animations/dragonite-pixel-48.gif`.
- `ml/` — Optional isolated offline Python TF-IDF & synthetic analytics scripts (not required by Next.js/Vercel).
- `tests/` — Unit tests (`tests/unit/*.test.ts`) and Playwright E2E/responsive specs (`tests/e2e/*.spec.ts`).

## Key Architectural Invariants
1. **Integer paise everywhere:** All selling prices, MRPs, coupon caps, delivery charges, and totals stay in integer paise.
2. **Storage vs payment separation:** Supabase account state (`storageMode`) operates independently of `PAYMENT_MODE` (`demo` vs `razorpay_test`).
3. **Fail-closed security:** `rzp_live_*` rejected, admin access verified strictly against `public.user_roles`, guest merge idempotent via `public.idempotency_keys`, zero demo orders merged into connected accounts.
4. **Cold-load mobile budget:** `@supabase/ssr`, `DaltonAssist`, and `VisualSearchModal` are lazily loaded so cold 360px homepage transfer stays at `2.24 MB` (`516 KB` JS, `164 KB` images, `21` requests).
