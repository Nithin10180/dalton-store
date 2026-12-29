# DALTON Test Report

Date: 29 December 2026  
Environment: Windows (`pwsh`), Node.js `v24.19.0`, npm `11.17.0`, Google Chrome (via Playwright `channel: "chrome"`), Next.js `15.5.31`

## 1. Starter Verification (Untouched Starter)

Executed from `c:\Users\91934\OneDrive\Desktop\rag_project\DALTON`:

- Command: `node --test reference/check.test.mjs`
- Result: **9 / 9 passed** (re-verified both before and after building `store/`)
- Independent catalogue audit vs `data/coverage.json`:
  - Products: `1,050` (exact match; `DLT-001`–`DLT-100`, `DLT-201`–`DLT-1150`; `0` reserved `DLT-101`–`DLT-200` leaked)
  - Unpublished concepts in `data/approved-concepts.json`: `100`
  - Departments: `21` × `50` products each
  - Stocked subcategories: `290`
  - Unique variant SKUs: `1,843`
  - Local WebP photos under `public/products/`: `1,050` (case-exact path match, valid `RIFF....WEBP`, `1,050` unique SHA-256 hashes, `36,254,880` bytes total, `212,190` bytes largest, `2` images ≤256 px long side: `DLT-358` and `DLT-372`)

## 2. Reproducible Importer Idempotency

Executed from `DALTON\store`:

- Run 1 (`node scripts/import-catalogue.mjs`): `copiedData: 5, copiedImages: 1050, copiedMisc: 9, runtimeStockTouched: false, runtimeOrdersTouched: false`
- Run 2 (`node scripts/import-catalogue.mjs`): `copiedData: 0, copiedImages: 0, copiedMisc: 0, runtimeStockTouched: false, runtimeOrdersTouched: false`
- Seed SQL generation (`node scripts/generate-seed-sql.mjs`): `supabase/0003_seed_catalogue.sql` (`4,100` lines, preserves `stock_on_hand` and `stock_reserved` on conflict)

## 3. Store Static Checks, Unit Tests & Production Build

Executed from `DALTON\store`:

| Check | Command | Outcome |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` | **PASS** (0 warnings, 0 errors) |
| Unit tests | `npm run test:unit` | **PASS** (**16 / 16**) |
| Production build | `npm run build` | **PASS** (26 routes built; First Load JS ~103–124 kB) |

Note on issue caught & fixed during unit testing: `DLT-101` initially matched `DLT-1010`–`DLT-1019` because tokenizing split on `-`. Updated `src/lib/search.ts` to require exact ID equality for `DLT-NNN` patterns (`DLT-101` now returns `0` results; `DLT-032` returns only `DLT-032`).

## 4. Playwright E2E, API Smoke & 10-Width Responsive Suite

Executed from `DALTON\store` against the built production server (`127.0.0.1:3107`):

- Command: `npx playwright test`
- Result: **3 / 3 suites passed**
  1. `tests/e2e/api-smoke.spec.ts` (**PASS**, `980 ms`) — `/api/mode` (`demo`), `/api/checkout/quote` parity (`DLT-032 × 2 = 99800`, `+ DLT-054 = 197730`), empty quote rejected (`400`), `/api/checkout/orders` fails closed (`409` in demo mode), `/api/webhooks/razorpay` disabled (`503`), home suggestions free of sensitive items.
  2. `tests/e2e/flows.spec.ts` (**PASS**, `39.5 s`) — Search `DLT-032` → select size `M` → add 2 (`₹998`, misses `DALTON10` by `₹1`) → resize `1440 → 390 → 1440` (size `M`, qty `2`, `₹998` preserved) → add `DLT-054` (`₹2,197`) → Apply best (`DALTON10` → `₹1,977.30`) → resize during checkout (`₹1,977.30` and sample address preserved) → simulate failure (cart intact) → submit once (exactly one demo order `DLT-00001`) → reload persistence → receipt download control → Buy again (no charge, `₹2,197`) → cancel order → `DLT-008 + WORK500 = ₹38,490` COD (`payment due on delivery`) → zero internal 4xx/5xx responses.
  3. `tests/e2e/responsive.spec.ts` (**PASS**, `1.5 m`) — Checked **13 routes** (`/`, `/search?q=t-shirt`, `/product/DLT-032`, `/offers`, `/collections/marvel`, `/cart`, `/checkout`, `/orders`, `/account`, `/account/login`, `/account/register`, `/admin`, `/credits`) across all **10 widths** (`320, 360, 390, 768, 1024, 1280, 1366, 1440, 1536, 1920`), landscape phone (`844×390`), 200% zoom equivalent (`683×384`), grid column counts (`2 @ 390px`, `3 @ 768px`, `4 @ 1024px`, `5 @ 1440px`), and keyboard Categories mega-menu open + `Escape` close.

Note on responsive defect caught & fixed: `/` initially overflowed by `8 px` at `768×1024` (`scrollWidth=776`) because the department `<Link>` card lacked `min-w-0` and `w-full` on its stacked text wrapper, and curated kit thumbnails used fixed `w-16` instead of fluid `grid-cols-3`. Both fixed in `src/components/HomeClient.tsx`; duplicate `Kids` quick-link removed from `src/components/Header.tsx`. Rebuilt and re-verified zero overflows across every route and width.

Representative screenshots saved in `store/docs/screenshots/` (`390×844`, `768×1024`, `1366×768`, `1920×1080`).

## 5. Unverified External Integration Steps (Credentials Unavailable)

The following require live external test accounts and were **NOT** run against external services (covered only by local unit tests and mock transports):
- Live Supabase Auth signup/login/recovery/RLS smoke execution against a hosted Postgres instance (`supabase/0001_initial_schema.sql`, `0002_rpc_and_settlement.sql`, `0003_seed_catalogue.sql`, `tests/rls_smoke.sql`)
- Live Razorpay Test Mode order creation, hosted Checkout modal (card/UPI/netbanking/wallet), signature verification, capture fetch, refund API, and public HTTPS webhook delivery
- Concurrency stress test on real Postgres rows for two simultaneous last-unit buyers / coupon redemptions
- Actual Vercel Hobby deployment build and cold-network throttling measurement
- Custom SMTP email delivery for public signup

## 6. Supabase Project & Account/Admin Hardening (29 December 2026)

- **Created Free Supabase Project via MCP:**
  - Org: `Nithin10180's Org` (`plan: free`)
  - Project: `dalton-store` (`ref: hagmbwjyrukmxqziwywx`, `region: ap-south-1` Mumbai, India, `status: ACTIVE_HEALTHY`)
- **Applied Migrations (31 / 31 public tables RLS-enabled):**
  - `initial_schema_and_rls` (`0001_initial_schema.sql` — added optional unverified `profiles.phone` with `phone_verified = FALSE` check, `handle_new_auth_user()` trigger defaulting new users to `customer`, `orders.is_simulated`, `'simulated_paid'` payment state distinct from `'captured'`, explicit `REVOKE`s on internal tables)
  - `rpc_and_settlement` (`0002_rpc_and_settlement.sql` — added `admin_transition_order` blocking manual Razorpay capture; supports `p_mode = 'demo'` simulated orders cleanly)
  - `harden_is_admin_check` (`0004_harden_is_admin.sql` — revoked `is_admin` from `anon`, prevented cross-UUID probing)
  - `fix_public_read_policies` (`0005_fix_public_read_policies.sql` — split public active-row SELECT policies from authenticated admin policies)
- **Live HTTP RLS Probe against `https://hagmbwjyrukmxqziwywx.supabase.co`:**
  - `GET /rest/v1/departments?select=key` → `HTTP 200` (`21` rows)
  - `GET /rest/v1/coupons?select=code` → `HTTP 200` (`3` rows)
  - `GET /rest/v1/serviceable_pincodes?select=pin_code` → `HTTP 200` (`9` rows)
  - `GET /rest/v1/products?select=id` → `HTTP 200` (`0` rows — awaiting local `SUPABASE_SECRET_KEY` + `node scripts/seed-supabase.mjs`)
  - `GET /rest/v1/orders`, `user_roles`, `approved_concepts`, `admin_audit_log` → `HTTP 401` (`42501`)
  - `POST /rest/v1/rpc/is_admin` (anon) → `HTTP 401`; `POST /rest/v1/rpc/create_checkout_order` (anon) → `HTTP 404`
- **Updated checks after auth/admin routes:** `npm run typecheck` **PASS**, `npm run lint` **PASS** (0 warnings), `npm run test:unit` **18 / 18 PASS**, `npm run build` **33 routes PASS**.
- **Remaining manual steps (requiring owner secrets / OAuth console):**
  - Paste `SUPABASE_SECRET_KEY` into `store/.env.local` and run `node scripts/seed-supabase.mjs` (imports all 1,050 products, 1,843 SKUs, 1,050 photo sources, and 100 unpublished concepts byte-exactly; `0` images uploaded to Supabase Storage)
  - Configure Google Cloud OAuth Client ID/Secret with Supabase redirect `https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback` and flip `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`
  - Configure custom SMTP if public signup email delivery is desired (keep SMS/OTP disabled)
  - Grant first admin UUID via `supabase/ADMIN-SETUP.md` and run two-customer + admin RLS tests
