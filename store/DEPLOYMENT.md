# Deployment Guide (GitHub & Vercel)

## Repository Layout
- **GitHub repository:** `https://github.com/Nithin10180/dalton-store`
- **Vercel Root Directory:** `store` (relative to the `dalton-store` Git repository root)
- **Framework Preset:** Next.js (App Router)
- **Install command:** `npm install`
- **Build command:** `npm run build`
- **Node version:** `>=20.11.0`

## Environment Variables for Vercel
For a safe ₹0 demo deployment:
```env
PAYMENT_MODE=demo
APP_ORIGIN=https://<your-vercel-domain>
```
Optional connected mode variables (add only after owner setup):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (server-only — NEVER prefix with `NEXT_PUBLIC_`)
- `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED`, `NEXT_PUBLIC_GITHUB_AUTH_ENABLED`, `NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED`
- `NEXT_PUBLIC_EMAIL_MAGIC_LINK_ENABLED`, `NEXT_PUBLIC_EMAIL_OTP_ENABLED`, `NEXT_PUBLIC_TOTP_MFA_ENABLED`
- `RAZORPAY_KEY_ID` (`rzp_test_*` only), `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`

## Clean-Clone Guarantee
- All 1,050 WebP images live inside `store/public/products/`.
- `store/data/products.json`, `departments.json`, `photo-sources.json`, and `approved-concepts.json` are self-contained inside `store/`.
- Zero parent-folder reads are required during `npm run build`.
- `store/ml/` is strictly optional and excluded from Next.js builds.
