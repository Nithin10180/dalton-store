# DALTON Build Status

Last updated: 30 December 2026  
Active local payment mode: **`PAYMENT_MODE=demo`** (zero external credentials required)  
Git repository: `https://github.com/Nithin10180/dalton-store` (latest pushed commit before this doc/test pass: `0d834be`)

## Verified (Implemented & Executed)
- **Starter selection & integrity:** Extracted only `ALL/Dalton-Ready-Large.zip` → `DALTON/` after path validation; starter files left intact; `node --test reference/check.test.mjs` **9/9 pass**.
- **Reproducible idempotent importer & expansion validator:** `npm run import:dry-run` validated `1,050` products, `21` departments, `290` groups, `1,843` unique SKUs, `1,050` unique SHA-256 WebPs (`36,254,880` bytes total, `2` low-res images `DLT-358`/`DLT-372`), `100` unpublished concepts (`DLT-101`–`DLT-200`), zero writes (`runtimeStockTouched: false`, `runtimeOrdersTouched: false`). `npm run validate:expansion` runs disabled-by-default (`ENABLE_EXPANSION_IMPORT=false`) report-only gap audit toward `2,100` products (`1,050` additional verified photos needed).
- **Complete 1,050-product catalogue:** `DLT-001`–`DLT-100` and `DLT-201`–`DLT-1150`; `0` reserved `DLT-101`–`DLT-200` leaked into shopping results or search.
- **Homepage interaction & category navigation upgrade:**
  - Interactive 8-slide `FeaturedCampaign` hero banner (`DLT-001`, `DLT-047`, `DLT-014`, `DLT-026`, `DLT-008`, `DLT-020`, `DLT-070`, `DLT-090`) with clickable image/headline/price, independent `View coupons`, prev/next arrows, pause/play toggle, hover zoom, touch swipe, and reduced-motion respect.
  - Horizontal `CategoryRail` (`Categories` left, edge-disabled circular arrows, clipping guard so partial labels never show, keyboard `ArrowLeft`/`ArrowRight`/`Home`/`End`, yellow active highlight, `See all` right).
  - Dedicated `/categories` directory displaying all `21` departments and `290` subcategories with dynamic counts, category search, quick chips (`T-shirt`, `Laptop`, `Shoes`, `Gaming`), clear filter/empty state, and expand/collapse cards.
  - 3-column desktop mega menu + mobile slide-out category drawer.
  - Merchandising `ProductCarousel` shelves (Today's Deals, Under ₹499/₹999/₹1,999, Best Discounts, Electronics, Men's/Women's/Kids, Sports, Gaming, Home, Wishlist Recs, Recommended for You, verified-only Marvel block `DLT-799`/`DLT-800`), `QuickViewModal`, and enhanced `ProductCard` actions (Buy Now, Compare, Share, Quick View, animated heart).
  - Clickable coupon strip & `/offers#coupon-CODE` live eligibility cards (`DALTON10`, `PLAY150`, `WORK500`) with Best Offer badge, shortfall calculation, Apply/Replace/Remove controls, and live cart total.
- **Animated brand logo (`Dragonite-Pixel-48.gif`):** Original transparent `48×48` pixel-art GIF (`GIF89a`, `24,638` bytes, `36` transparent frames, `2,580 ms`) served from `store/public/animations/dragonite-pixel-48.gif`. `D` slides right after `5s` (or on hover), Dragonite enters left with `image-rendering: pixelated` and subtle silhouette `drop-shadow` glow, completes the full `2.58s` cycle, exits while `D` returns with spring settle, repeats every `15s`, pauses/unmounts when tab hidden, and falls back to static `D` under `prefers-reduced-motion` or load error. Obsolete bird/DALLY files and old `957 KB` `dragonite.gif` removed.
- **Responsive storefront across 12 widths (`320`–`1920 px`):** 2/3/4/5-col grids, desktop mega menu + left filter sidebar, mobile bottom nav + drawers + single sticky purchase/checkout bar, landscape (`844×390`), 200% zoom (`683×384`), zero horizontal overflow across `15` routes.
- **Core flows, security & policy polish:** Product detail (single honest image, low-res guard, size guide cm/in, PIN check), wishlist, Buy Now isolation, cart with Undo & variant switch, Best Coupon recommender, 3 editable kits (`Desk Reset`, `Match Day`, `Yoga Corner`), Shop by Budget, Compare (max 3 same department), checkout simulator (success, failure+retry, pending, COD due), idempotent order creation, reload persistence, HTML-escaped downloadable/printable demo receipt (`maskIndianMobile`), Buy again reorder, cancellation, returns UI, verified reviews UI (`No reviews yet`), `/help` with explicit `#delivery`, `#returns`, `#privacy`, `#terms`, `#contact` anchors + support cases, `/account` separating `storageMode` from `paymentMode` via `/api/mode`, searchable `/credits`, and local-only `/admin` console.
- **Static checks, unit tests & production build:** `tsc --noEmit` (`0` errors), ESLint (`0` warnings/errors), **`20/20` unit tests** (including exact coupon threshold boundaries, disabled codes, concurrency/idempotency/failed-after-captured invariants, Razorpay HMAC/webhook mocks), production `next build` (**`38` route entries / `34` static pages**, shared First Load JS `103 kB`).
- **Playwright E2E regression (6 suites, 11/11 tests pass):** `api-smoke.spec.ts` (`1/1`), `dalton-navigation.spec.ts` (`5/5`), `dragonite-logo.spec.ts` (`1/1`), `flows.spec.ts` (`1/1`), `keyboard-and-budget.spec.ts` (`2/2` — keyboard-only checkout + cold `360px` mobile transfer measurement), `responsive.spec.ts` (`1/1` — `15` routes × `12` widths).
- **Bundle & source size (`store/` excluding `node_modules`, `.next`, test output, `.env.local`):** `1,193` files, **`42.92 MB`** (`public/` `34.65 MB`, `data/` `1.94 MB`, `src/` `0.5 MB`, `supabase/` `2.89 MB`, `docs/` `2.57 MB`) — well under the `100 MB` Vercel Hobby CLI upload limit.

## Supabase Live Project Status (Free Tier, `ap-south-1` Mumbai)
- **Verified Live:** Project `dalton-store` (`ref: hagmbwjyrukmxqziwywx`, `ACTIVE_HEALTHY`); all `31` public tables created with RLS enabled; `21` departments, `3` coupons, and `9` sample PIN codes seeded & verified HTTP `200`; private tables and RPCs verified blocked (`401`/`404`) for `anon`; Security Advisor `anon` warning cleared.
- **Implemented & Built:** Separate `storageMode` vs `paymentMode`, `/auth/callback`, `/auth/logout`, `/account/forgot-password`, `/account/reset-password`, Google OAuth UI (flagged off via `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false`), `/api/account/merge-guest` (cart + saved only, never demo orders), `/api/account/profile` (optional normalized unverified `+91`/10-digit mobile), `/admin/login`, server-verified `/admin` (redirects unauthenticated to `/admin/login`, `403` for non-admin), `/api/admin/orders`, `scripts/seed-supabase.mjs`, `scripts/manage-admin.mjs`, `supabase/ADMIN-SETUP.md`.

## Pending External Owner Credentials / Hosting Steps
- Paste `SUPABASE_SECRET_KEY` into gitignored `store/.env.local` and run `node scripts/seed-supabase.mjs` to import all `1,050` products, `1,843` SKUs, `1,050` photo sources, and `100` concepts (`0` images uploaded to Supabase Storage).
- Optional Google Cloud OAuth Client ID/Secret (`https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback`) and flip `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.
- Optional custom SMTP for public signup email delivery (keep SMS/WhatsApp/OTP disabled).
- Grant first admin UUID per `supabase/ADMIN-SETUP.md` and run live two-customer + admin RLS smoke verification (`supabase/tests/rls_smoke.sql`).
- Optional Razorpay Standard Checkout Test Mode (`rzp_test_*` keys + webhook secret + public HTTPS endpoint) — unit-tested with mocks and fail-closed in demo mode.
- Public Vercel deployment build & real 4G/compressed wire-transfer profiling.

## Blocked / Intentionally Disabled
- Live payments (`rzp_live_*`), paid SMS/OTP/email APIs, external account creation, and commercial activation remain intentionally disabled.
