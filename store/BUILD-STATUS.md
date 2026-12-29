# DALTON Build Status

Last updated: 29 December 2026  
Active local payment mode: **`PAYMENT_MODE=demo`** (zero external credentials required)

## Verified (Implemented & Executed)
- Starter selection & integrity: extracted only `ALL/Dalton-Ready-Large.zip` → `DALTON/` after path validation; starter files left intact; `node --test reference/check.test.mjs` **9/9 pass**.
- Reproducible idempotent importer (`scripts/import-catalogue.mjs`): verified twice (`copiedImages: 1050` run 1, `copiedImages: 0` run 2); self-contained `store/` builds cleanly without reading parent folders.
- Complete 1,050-product catalogue (`21 × 50`, `290` groups, `1,843` unique SKUs, `1,050` verified unique WebPs, `0` reserved `DLT-101`–`DLT-200` products).
- Responsive storefront across 320–1920 px (2/3/4/5-col grids, desktop mega menu + left filter sidebar, mobile bottom nav + drawers + single sticky purchase/checkout bar, landscape, 200% zoom, zero horizontal overflow).
- Search & merchandising: typo-tolerant search (`crocks`, `tourser`, `keybord`, `hedphones`, `laptop under 50000`), exact `shirt` excluding T-shirts, whole-word audience tokens, exact ID matching (`DLT-101` returns 0), shareable URL filters, Marvel collection roadmap (`DLT-799`/`DLT-800` only stocked), Archive collection, sensitive home-suggestion suppression.
- Core flows: product detail (single honest image, low-res guard for `DLT-358`/`DLT-372`, variant choice required, size guide cm/in, PIN check), wishlist, Buy Now isolation, cart with Undo & variant switch, Best Coupon recommender, 3 editable kits (`Desk Reset`, `Match Day`, `Yoga Corner`), Shop by Budget, Compare (max 3 same department), checkout simulator (success, failure+retry, pending, COD due), idempotent order creation, reload persistence, downloadable/printable demo receipt, Buy again reorder, cancellation, returns UI, verified reviews UI (`No reviews yet`), help/support cases, searchable `/credits`, and local-only `/admin` console (with `DLT-101`–`DLT-200` sourcing queue & scope gaps).
- Pricing & security checks: integer-paise unit tests (`16/16 pass`), API smoke (`PASS`), mocked Razorpay HMAC/webhook/capture/live-key-rejection tests (`PASS`), strict `typecheck` (`0` errors), ESLint (`0` warnings/errors), production `next build` (`26` routes).
- Full Playwright E2E + resize preservation (`1440 → 390 → 1440` and checkout resize) + 10-width responsive suite: **3/3 suites pass**.

## Implemented, Pending External Credentials / Hosting Tests
- Supabase Postgres schema, RLS policies, and transactional RPCs (`supabase/0001_initial_schema.sql`, `0002_rpc_and_settlement.sql`, `0003_seed_catalogue.sql`, `supabase/tests/rls_smoke.sql`) — SQL authored and generated, not yet executed against a hosted Supabase project.
- Supabase Auth email/password UI and SSR clients (`/account/login`, `/account/register`, `src/lib/supabase/*`) — ready for `.env.local` keys.
- Razorpay Standard Checkout Test Mode routes (`/api/checkout/orders`, `/api/payments/razorpay/verify`, `/api/webhooks/razorpay`) — unit-tested with mocks and fail-closed guards; live sandbox checkout & webhook delivery require `rzp_test_*` keys, Supabase DB, and public HTTPS webhook URL.
- Disabled-by-default expansion batch validator (`scripts/validate-expansion.mjs`) — ready for future 2,100-product milestone review.

## Blocked / Intentionally Disabled
- Live payments (`rzp_live_*`), public deployment/push to GitHub/Vercel, external account creation, paid SMS/email/APIs, and commercial activation are intentionally disabled/unperformed.

## Supabase Update (29 December 2026)
- **Verified Live:** Free project `dalton-store` (`hagmbwjyrukmxqziwywx`, `ap-south-1` Mumbai) created & `ACTIVE_HEALTHY`; all 31 tables created with RLS enabled; 21 departments, 3 coupons, and 9 sample PIN codes seeded & verified HTTP 200; private tables and RPCs verified blocked (`401`/`404`) for `anon`; Security Advisor `anon` warning cleared.
- **Implemented & Built (`33` routes, `18/18` unit tests):** Separate `storageMode` vs `paymentMode`, `/auth/callback`, `/auth/logout`, `/account/forgot-password`, `/account/reset-password`, Google OAuth UI (flagged off until OAuth keys added), `/api/account/merge-guest` (cart + saved only, never demo orders), `/api/account/profile` (optional normalized unverified `+91`/10-digit mobile), `/admin/login`, server-verified `/admin` (redirects unauthenticated to `/admin/login`, `403` for non-admin), `/api/admin/orders`, `scripts/seed-supabase.mjs`, `scripts/manage-admin.mjs`, `supabase/ADMIN-SETUP.md`.
- **Awaiting Owner Secret / Console Setup:** `SUPABASE_SECRET_KEY` in `store/.env.local` → run `node scripts/seed-supabase.mjs` to import all 1,050 products (`0` images uploaded to Storage); Google Cloud OAuth Client ID/Secret; optional custom SMTP; two-customer + admin interactive Auth verification; first-admin UUID grant.
