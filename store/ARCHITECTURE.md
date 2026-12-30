# DALTON Architecture Notes

## Design Goals
1. **Single source of truth:** `data/products.json` is the only product seed (1,050 active products: `DLT-001`–`DLT-100`, `DLT-201`–`DLT-1150`). `DLT-101`–`DLT-200` remain unpublished in `data/approved-concepts.json` and never appear in shopping results or search.
2. **Self-contained deployment:** `scripts/import-catalogue.mjs` validates IDs, counts, case-exact paths, WebP magic bytes, and SHA-256 checksums before copying required files once into `store/`. Builds never read parent folders.
3. **Integer-paise pricing parity:** `src/lib/pricing.ts` computes selling subtotals, item savings, coupons (`DALTON10`, `PLAY150`, `WORK500`), delivery threshold (`₹499` **before** coupons), and totals in safe integer paise. Postgres RPC `create_checkout_order` enforces identical rules transactionally on the server.
4. **Automatic responsiveness:** Single URL structure across 320–1920 px using CSS Grid, Flexbox, Tailwind responsive breakpoints, and CSS container queries (`.product-grid-shell`). Viewport resizing preserves cart, selected variants, coupons, checkout drafts, and idempotency keys.

## Key Directories

```
store/
├── data/                  # Canonical copied JSON manifests + import-manifest.json
├── docs/screenshots/      # Representative privacy-safe responsive screenshots
├── licenses/              # ABO CC BY 4.0, ABO README, Lucide, Plus Jakarta Sans OFL
├── public/
│   ├── animations/        # Transparent 48x48 pixel-art Dragonite GIF logo (24.6 KB)
│   ├── fonts/             # Self-hosted Plus Jakarta Sans variable WOFF2
│   ├── licenses/          # Publicly linked licence files
│   └── products/          # 1,050 verified local WebP photos (21 departments)
├── scripts/               # import-catalogue.mjs, validate-expansion.mjs, generate-seed-sql.mjs, seed-supabase.mjs, manage-admin.mjs, create-test-users.mjs
├── src/
│   ├── app/               # Next.js App Router pages (incl. /categories, /auth/*, /admin/login) & API route handlers
│   ├── components/        # StoreProvider, Header (+CategoryRail/mega menu), AnimatedBrandLogo, FeaturedCampaign, ProductCarousel, QuickViewModal, etc.
│   └── lib/               # auth, catalogue, config, currency, phone, pricing, razorpay, search, serviceability, supabase, types
├── supabase/              # 0001..0005 migrations+RLS, transactional RPCs, idempotent seed, ADMIN-SETUP.md, tests/rls_smoke.sql
└── tests/                 # unit/ (node:test + tsx) and e2e/ (Playwright)
```

## Security & Trust Boundaries
- `src/lib/razorpay.ts`, `src/lib/catalogue.ts`, `src/lib/supabase/server.ts`, and `src/lib/supabase/admin.ts` import `server-only` so privileged modules cannot enter browser bundles.
- `next.config.ts` sets CSP allowing only `'self'` plus official Razorpay Checkout origins, `Permissions-Policy: geolocation=()`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, and `Cache-Control: no-store, private` + `X-Robots-Tag: noindex, nofollow` on `/checkout`, `/orders`, `/account`, `/admin`, and `/api/*`.
- Webhook endpoint `/api/webhooks/razorpay` reads untouched request bytes via `request.arrayBuffer()`, enforces a 256 KB cap, validates `X-Razorpay-Signature` with `timingSafeEqual` against `RAZORPAY_WEBHOOK_SECRET`, and records `x-razorpay-event-id` durably.
- Supabase RLS is enabled on all 31 tables. Protected admin privileges live in `public.user_roles` (never editable profile metadata), and privileged RPCs revoke `PUBLIC`, `anon`, and `authenticated` execution rights.
