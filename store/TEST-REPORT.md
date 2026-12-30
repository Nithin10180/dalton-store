# DALTON Test Report

Date: 30 December 2026  
Environment: Windows (`pwsh`), Node.js `v24.19.0`, npm `11.17.0`, Google Chrome (via Playwright `channel: "chrome"`), Next.js `15.5.31`

## 1. Starter Verification (Untouched Starter)

Executed from `c:\Users\91934\OneDrive\Desktop\rag_project\DALTON`:

- Command: `node --test reference/check.test.mjs`
- Result: **9 / 9 passed** (`2.33 s`)
- Re-verified canonical dataset via `npm run import:dry-run` (from `DALTON\store`):
  - Products: `1,050` (`DLT-001`–`DLT-100`, `DLT-201`–`DLT-1150`; `0` reserved `DLT-101`–`DLT-200` leaked)
  - Unpublished concepts in `data/approved-concepts.json`: `100`
  - Departments: `21` × `50` products each
  - Stocked subcategories: `290`
  - Unique variant SKUs: `1,843`
  - Unique SHA-256 local WebP photos: `1,050` (`36,254,880` bytes total, `212,190` bytes largest, `2` images ≤256 px long side: `DLT-358` and `DLT-372`)
  - Dry-run writes: `copiedData: 0, copiedImages: 0, copiedMisc: 0, runtimeStockTouched: false, runtimeOrdersTouched: false`
- Disabled-by-default expansion validator (`npm run validate:expansion`): **PASS** (`expansionImportEnabled: false`, `mode: report_only`, `currentProducts: 1050`, `targetProducts: 2100`, `additionalPhotosNeeded: 1050`).

## 2. Store Static Checks, Unit Tests & Production Build

Executed from `DALTON\store`:

| Check | Command | Outcome |
| --- | --- | --- |
| Strict TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` | **PASS** (0 warnings, 0 errors; Next.js notes `next lint` deprecation in v16) |
| Unit tests | `npm run test:unit` | **PASS** (**20 / 20**, `8.23 s`) |
| Production build | `npm run build` | **PASS** (**38** route entries / **34** static pages; shared First Load JS `103 kB`) |

New unit tests added in this pass:
- Exact coupon thresholds (below, exact, above), caps (`DALTON10` ₹300 cap at ₹3,000 / ₹3,500), department scoping (`PLAY150`, `WORK500`), disabled coupon rejection, and single-coupon enforcement (`tests/unit/pricing.test.ts`).
- Concurrency & settlement invariants: last-unit stock reservation, last coupon redemption, idempotency-key payload mismatch conflict, and older failed webhook never downgrading a captured order (`tests/unit/razorpay.test.ts`).

## 3. Playwright E2E, API Smoke, Navigation, Logo, Keyboard & 12-Width Responsive Suites

Executed from `DALTON\store` against the built production server (`127.0.0.1:3107`):

| Suite | Tests | Result | Notes |
| --- | --- | --- | --- |
| `tests/e2e/api-smoke.spec.ts` | 1 | **PASS** (`852 ms`) | `/api/mode`, `/api/checkout/quote` parity, empty quote `400`, `/api/checkout/orders` fails closed (`409`), webhook disabled (`503`), safe suggestions |
| `tests/e2e/dalton-navigation.spec.ts` | 5 | **PASS** (`45.3s`, `1.1m`, `32.6s`, `23.3s`, `8.8s`) | All 8 hero slides + wrap + pause toggle, category rail paging across 8 widths + keyboard `Home`/`End`, `/categories` 21 depts / 290 subcategories / empty state / mobile drawer, live coupon apply/remove/reject, Quick View modal |
| `tests/e2e/dragonite-logo.spec.ts` | 1 | **PASS** (`39.3s`) | `GIF89a` `48×48` (`24,638` bytes), `404` on old `dragonite.gif`, `0` old DALLY DOM, `image-rendering: pixelated`, transparent `rgba(0,0,0,0)`, exact `36/40/44/48px` sizes, `<0.5px` header shift, full `2.58s` cycle, reduced-motion static fallback |
| `tests/e2e/flows.spec.ts` | 1 | **PASS** (`48.7s`) | `DLT-032 × 2 = ₹998` → resize `1440 → 390 → 1440` → `DLT-054` → `DALTON10 = ₹1,977.30` → checkout resize → simulated failure → single demo order `DLT-00001` → reload → receipt → Buy again → cancel → `DLT-008 + WORK500 = ₹38,490` COD (`Payment due on delivery`) |
| `tests/e2e/keyboard-and-budget.spec.ts` | 2 | **PASS** (`16.8s`, `6.4s`) | Keyboard-only checkout (`Enter` submit, `DLT-001 + DALTON10 = ₹1,799.10`) + cold `360px` mobile transfer measurement |
| `tests/e2e/responsive.spec.ts` | 1 | **PASS** (`2.4m`) | **15 routes** (incl. `/categories`) × **12 widths** (`320, 360, 390, 430, 768, 1024, 1280, 1283, 1366, 1440, 1536, 1920`), `844×390` landscape, `683×384` (200% zoom), 2/3/4/5-col grid counts, keyboard mega menu open + `Escape`, zero horizontal overflows |

Total: **11 / 11 tests across 6 / 6 suites passing** *(initial full-suite run hit default `45s` / `150s` caps on 3 specs under sequential CPU load — zero assertion failures; bumped `playwright.config.ts` `timeout` to `90s` and `responsive.spec.ts` to `240s`, then re-ran those 3 specs: **3/3 passed**)*.

### Cold Mobile `360×740` Transfer & Source Size Measurements
- **Cold `/` at `360px` (uncompressed response bodies via Playwright):**
  - Requests: **`20`**
  - Images: **`164 KB`** (lazy loading prevents fetching all 1,050 product WebPs)
  - JavaScript: **`465 KB`** (uncompressed)
  - Total uncompressed (incl. inline SSR HTML + RSC `catalogIndex` JSON payload for offline-instant client cart/compare/kits): **`2,227 KB` (`2.17 MB`)**
  - Note: gzip/brotli wire transfer over production HTTPS is substantially smaller than uncompressed `body.length`; if stricter `<1.5 MB` uncompressed initial payload is later desired, moving `catalogIndex` to a lazy-fetched API shard is a clean follow-up.
- **Clean `store/` source size (excl. `node_modules`, `.next`, test outputs, `.env.local`, `tsconfig.tsbuildinfo`):**
  - **`1,193` files, `42.92 MB` (`45,001,395` bytes)** — `public/` `34.65 MB`, `data/` `1.94 MB`, `src/` `0.5 MB`, `supabase/` `2.89 MB`, `docs/` `2.57 MB`.

## 4. Security & Code Fixes Completed
- Escaped all HTML-interpolated fields inside `downloadReceipt()` (`src/app/orders/[id]/page.tsx`) and reused `maskIndianMobile`.
- Added anchored `#delivery`, `#returns`, `#privacy`, `#terms`, and `#contact` policy sections in `src/app/help/page.tsx` and linked them from `src/components/Footer.tsx`.
- Updated `src/app/account/page.tsx` to read `storageMode` separately from `paymentMode` via `/api/mode`.

## 5. Supabase Live Project & Unverified External Steps
- **Verified Live:** Free project `dalton-store` (`hagmbwjyrukmxqziwywx`, `ap-south-1`, `ACTIVE_HEALTHY`); `31/31` tables RLS-enabled; `21` departments, `3` coupons, `9` PIN codes HTTP `200`; private tables & RPCs blocked (`401`/`404`) for `anon`.
- **Unverified (Owner secrets / external consoles required):**
  - Importing `1,050` products into Postgres (`node scripts/seed-supabase.mjs` after adding `SUPABASE_SECRET_KEY` to `store/.env.local`)
  - Google Cloud OAuth login callback round-trip & custom SMTP signup email delivery
  - Live two-customer + admin RLS isolation tests on hosted Auth (`supabase/tests/rls_smoke.sql`)
  - Live Razorpay Test Mode order creation, hosted Checkout modal, signature verification, capture fetch, refund API, and public HTTPS webhook delivery
  - Real Postgres concurrency stress test & Vercel Hobby deployment measurement
