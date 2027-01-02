# Supabase Database Setup (`dalton-store`)

## Live Project Summary (Verified)
- **Project name:** `dalton-store`
- **Project ref:** `hagmbwjyrukmxqziwywx`
- **Region:** `ap-south-1` (Mumbai, India) — Free tier (₹0/month)
- **Status:** `ACTIVE_HEALTHY`
- **Public tables:** **39 tables** with **Row-Level Security (RLS)** enabled across all tables.

## Applied Migrations
1. `0001_initial_schema.sql` — 31 core tables (catalogue, profiles, protected `user_roles`, addresses, carts, quotes, coupons, orders, order_lines, payments, webhooks, returns, refunds, reviews, support, audit log)
2. `0002_checkout_rpcs.sql` — Atomic server checkout & Razorpay settlement functions
3. `0003_seed_reference.sql` — 21 departments, 3 coupons (`DALTON10`, `PLAY150`, `WORK500`), 9 serviceable PIN codes
4. `0004_harden_is_admin.sql` — Restricted `is_admin()` execution privileges
5. `0005_fix_public_read_policies.sql` — Public read access for catalogue reference tables
6. `0006_v3_features.sql` — **8 additive V3 tables** (`named_wishlists`, `named_wishlist_items`, `notifications`, `reward_ledger`, `saved_custom_kits`, `product_questions`, `product_alerts`, `hero_banners`) with strict RLS

## Current Row Counts (Verified Live)
- `departments`: **21**
- `coupons`: **3**
- `serviceable_pincodes`: **9**
- `products`, `product_variants`, `photo_sources`, `approved_concepts`: **0** (awaiting owner `SUPABASE_SECRET_KEY`)

## Completing the 1,050-Product Seed (Idempotent)
1. Copy your server-only **secret (`service_role`) key** from **Supabase → Project Settings → API Keys**.
2. Paste it into `store/.env.local` as `SUPABASE_SECRET_KEY=<your-key>` (never commit this file).
3. Run twice to verify idempotency:
   ```powershell
   cd DALTON\store
   node scripts/seed-supabase.mjs
   node scripts/seed-supabase.mjs
   ```
   Expected result: `1,050` products, `1,843` variants, `1,050` photo source records, `100` unpublished approved concepts, zero duplicate rows.
4. Keep all 1,050 WebP images locally under `store/public/products/` — **do not** upload a second copy to Supabase Storage.

## First Admin Role Grant (Owner-Run SQL)
See `supabase/ADMIN-SETUP.md` — grant `role = 'admin'` in `public.user_roles` to a verified Auth UUID only. Customers can never promote themselves.
