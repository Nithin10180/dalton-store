# DALTON — Mobile-First Indian E-Commerce Portfolio Demo

A mobile-first Indian e-commerce demo with **1,050 products across 21 departments**, budget shopping, editable bundles, coupon recommendations, order history, and simulated checkout. Built with **Next.js 15 App Router**, **React 19**, **strict TypeScript**, and **Tailwind CSS v4**.

- **Suggested GitHub repository:** `dalton-store` (`https://github.com/Nithin10180/dalton-store`)
- **Default operating mode:** `PAYMENT_MODE=demo` (runs locally with **zero external credentials**, zero paid services, and zero real money or fulfilment)
- **Self-contained root:** `store/` (contains all runtime data, 1,050 WebP images, local Plus Jakarta Sans font, licences, migrations, tests, and lockfile — builds without reading any parent directory)

## Quick Start (Windows PowerShell)

```powershell
Set-Location "c:\Users\91934\OneDrive\Desktop\rag_project\DALTON\store"
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. (If port `3000` is occupied, run `npm run dev -- -p 3107` and open `http://localhost:3107`.)

### Production Build & Run

```powershell
Set-Location "c:\Users\91934\OneDrive\Desktop\rag_project\DALTON\store"
npm run build
npm run start -- -p 3107 -H 127.0.0.1
```

## Available npm Scripts

| Script | Purpose |
| --- | --- |
| `npm run import:catalogue` | Validate canonical starter `data/` + `public/products/` and copy idempotently into `store/` |
| `npm run import:dry-run` | Validate catalogue integrity & checksums without writing files |
| `npm run validate:expansion` | Disabled-by-default dry-run validator & gap report toward 2,100 products (100/dept) |
| `npm run db:seed-sql` | Regenerate idempotent `supabase/0003_seed_catalogue.sql` (never resets sold stock or orders) |
| `npm run db:create-test-users` | Owner-only helper to create two Supabase test accounts with generated random passwords |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint check (`next lint`) |
| `npm run test:unit` | Run 20 Node/TSX unit tests (catalogue, pricing boundaries, search, Razorpay mocks & invariants) |
| `npm run test:e2e` | Run all 6 Playwright E2E suites (API smoke, navigation, Dragonite logo, flows, keyboard/budget, 12-width responsive) |
| `npm run build` | Production Next.js build |
| `npm run verify` | Run `typecheck`, `lint`, `test:unit`, and `build` |

## Zero-Key Demo vs. Connected Test Mode

### `PAYMENT_MODE=demo` (Default)
- Persists cart, wishlist, Buy Now basket, sample Bengaluru (`560068`) delivery PIN, sample address book, order history, returns, reviews, support cases, and local admin changes in browser `localStorage`.
- Supports simulated **success**, **failure + retry**, **pending + manual capture/fail**, and **Cash on Delivery** (always marked `Payment due (COD)`).
- Never collects card numbers, CVVs, OTPs, or UPI PINs.
- `/api/checkout/orders` fails closed (`409`) and `/api/webhooks/razorpay` stays disabled (`503`) so connected payments are never faked.

### `PAYMENT_MODE=razorpay_test` (Optional, credentials required)
Copy `.env.example` to `.env.local` and supply:
- `APP_ORIGIN`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only)
- `RAZORPAY_KEY_ID` (`rzp_test_*` only — `rzp_live_*` is strictly rejected)
- `RAZORPAY_KEY_SECRET`
- `RAZORPAY_WEBHOOK_SECRET`

Run SQL migrations in order (`supabase/0001_initial_schema.sql`, `supabase/0002_rpc_and_settlement.sql`, `supabase/0003_seed_catalogue.sql`) on your Supabase project. Note: Supabase built-in email has strict delivery limits; configure custom SMTP before enabling public signups.

## Git & Vercel Deployment Notes

- **Detected existing Git root:** `C:/Users/91934` (no nested `.git` repository was created inside `DALTON/` or `store/`).
- **Vercel Root Directory relative to current Git root:** `OneDrive/Desktop/rag_project/DALTON/store`
- **Vercel Root Directory if `DALTON/` is later made its own repo root:** `store`
- **Measured `store/` source size (excluding `node_modules/`, `.next/`, test output, `.env.local`):** `42.92 MB` (`1,193` files: `public/` 34.65 MB, `data/` 1.94 MB, `src/` 0.5 MB, `supabase/` 2.89 MB, `docs/` 2.57 MB) — comfortably under the 100 MB Vercel Hobby CLI upload ceiling.
- **Provider limits to verify before deploying:** Vercel Hobby is personal/non-commercial only (`https://vercel.com/legal/terms`, `https://vercel.com/docs/limits`). Supabase Free projects pause after inactivity (`https://supabase.com/pricing`). Live Razorpay processing requires a reviewed commercial deployment, business onboarding, and applicable fees (`https://razorpay.com/pricing/`).

## Commercial Readiness Checklist (Not Enabled)

Do not enable real orders or live payments on this demo build. Moving to production requires:
- [ ] Commercial hosting plan (Vercel Pro or equivalent)
- [ ] Verified inventory, supplier agreements, and brand/trademark licensing
- [ ] Merchant onboarding, KYC, live Razorpay account, GSTIN/tax invoicing, legal terms & privacy policy
- [ ] Custom SMTP, production monitoring, automated refunds/reconciliation alerts, and carrier shipping integration
- [ ] Fresh security review and penetration test

## Photo Attribution & Licences

All 1,050 local WebP product photos are verified against SHA-256 checksums inside `data/photo-sources.json`. Searchable attributions live at `/credits` and full licence texts are bundled under `licenses/` and `public/licenses/` (Amazon Berkeley Objects CC BY 4.0, Wikimedia Commons, The Metropolitan Museum of Art, Unsplash, Pexels, Burst by Shopify, Plus Jakarta Sans OFL, and Lucide ISC).
