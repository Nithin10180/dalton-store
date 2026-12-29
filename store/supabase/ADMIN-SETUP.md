# DALTON Supabase Setup, Google OAuth & Admin Guide

## Created Free Project
- **Organization:** `Nithin10180's Org` (Free plan, `$0/month`)
- **Project name:** `dalton-store`
- **Project ref:** `hagmbwjyrukmxqziwywx`
- **Region:** `ap-south-1` (Mumbai, India)
- **Status:** `ACTIVE_HEALTHY`

## 1. Local Environment Variables (`store/.env.local`, gitignored)
`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are configured locally in `store/.env.local` (never committed).

To enable **server-side seeding, transactional connected checkout, and owner admin scripts**, copy your project's **Secret key** (`sb_secret_...` or `service_role`) from:
`Supabase Dashboard → Project Settings → API Keys → Secret keys`
and paste it locally into `store/.env.local`:

```env
SUPABASE_SECRET_KEY=your_secret_key_here
```

## 2. Import All 1,050 Products (Byte-Exact, Zero Duplicates)
All 21 departments, 3 coupons, and 9 sample delivery PIN codes are already seeded. After setting `SUPABASE_SECRET_KEY` in `store/.env.local`, run from `store/`:

```powershell
node scripts/seed-supabase.mjs
```

Running this repeatedly is safe: `product_variants` uses `ignore-duplicates` so sold stock and reservations are never reset. **Product WebP photos remain bundled inside `store/public/products/`** — they are NOT duplicated into Supabase Storage.

## 3. Configure Redirect URLs & Google OAuth
Do **NOT** confuse Google's redirect URI with the Next.js app callback URL:

1. **Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client ID (Web application)**
   - **Authorised JavaScript origins:**
     - `http://localhost:3000`
     - `http://127.0.0.1:3107`
     - *(your deployed Vercel origin later, e.g. `https://dalton-store.vercel.app`)*
   - **Authorised redirect URI (points to Supabase, NOT your Next.js app):**
     - `https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback`
2. **Supabase Dashboard → Authentication → Providers → Google**
   - Enable Google and paste the Google Client ID and Client Secret (kept only in Supabase, never in Git or `.env.local`).
3. **Supabase Dashboard → Authentication → URL Configuration**
   - **Site URL:** `http://127.0.0.1:3107` (change to your Vercel URL when deployed)
   - **Redirect URLs (points to your Next.js app):**
     - `http://localhost:3000/auth/callback`
     - `http://127.0.0.1:3107/auth/callback`
     - `http://localhost:3000/account/reset-password`
     - `http://127.0.0.1:3107/account/reset-password`
4. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in `store/.env.local` to show the prioritized **Continue with Google** button.

## 4. Email Delivery Note (Free Tier)
Supabase's built-in email service is rate-limited and restricted to authorised project team addresses. Do not promise public signup email delivery until you configure a custom SMTP provider in `Supabase Dashboard → Authentication → SMTP Settings`. Keep SMS / WhatsApp / OTP **disabled**.

## 5. First-Admin Grant & Revocation (Owner-Only, No Public Admin Signup)
Every new user defaults strictly to `customer` via the `on_auth_user_created` database trigger on `auth.users`.

1. Sign up your own email or Google account normally in DALTON.
2. Copy your verified **User UUID** from `Supabase Dashboard → Authentication → Users`.
3. Grant admin access (in Supabase SQL Editor):

```sql
INSERT INTO public.user_roles (user_id, role, granted_at)
VALUES ('YOUR-VERIFIED-AUTH-USER-UUID', 'admin', NOW())
ON CONFLICT (user_id) DO UPDATE SET role = 'admin', granted_at = NOW();
```

Or via CLI (with `SUPABASE_SECRET_KEY` set locally):
```powershell
node scripts/manage-admin.mjs grant YOUR-VERIFIED-AUTH-USER-UUID
```

4. **Revoke admin access:**
```sql
UPDATE public.user_roles SET role = 'customer', granted_at = NOW()
WHERE user_id = 'YOUR-VERIFIED-AUTH-USER-UUID';
```
Or:
```powershell
node scripts/manage-admin.mjs revoke YOUR-VERIFIED-AUTH-USER-UUID
```

## 6. Disable Automatic Table Exposure Check
In `Supabase Dashboard → Project Settings → Data API`, keep **Data API Enabled** and verify automatic exposure stays restricted — all 31 tables have **Row Level Security enabled**, and broad `anon` access to internal tables (`webhook_events`, `idempotency_keys`, `rate_limits`, `admin_audit_log`, `reconciliation_cases`, `inventory_movements`, `approved_concepts`) has been explicitly revoked.
