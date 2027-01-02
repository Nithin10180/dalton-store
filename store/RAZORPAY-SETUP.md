# Razorpay Test Mode Setup

DALTON defaults to `PAYMENT_MODE=demo` (completely offline, zero credentials). Connected sandbox checkout is implemented in `src/app/checkout/page.tsx` and verified server-side through:
- `POST /api/checkout/orders` — verifies stock, integer-paise totals, coupons, creates order & Razorpay Test order
- `POST /api/payments/razorpay/verify` — checks HMAC signature + provider payment capture fetch
- `POST /api/webhooks/razorpay` — validates raw webhook HMAC signature + idempotent event settlement

## Strict Safety Rules
- Keys starting with `rzp_live_` are **rejected immediately** (`liveKeyRejected: true`).
- Card numbers, CVVs, banking passwords, and UPI PINs are **never** collected inside DALTON.
- Failed/unconfigured Test Mode **never** falls back silently to a fake successful order.

## Configuration Steps (Optional Free Sandbox)
1. Create a free Razorpay account and keep the toggle strictly in **Test Mode**.
2. Generate **Test API Keys** (`rzp_test_...`) and a **Webhook Secret** (pointing to `https://<your-domain>/api/webhooks/razorpay`).
3. Add to `store/.env.local` (or Vercel Environment Variables):
   ```env
   PAYMENT_MODE=razorpay_test
   NEXT_PUBLIC_SUPABASE_URL=https://hagmbwjyrukmxqziwywx.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
   SUPABASE_SECRET_KEY=<server-only-secret-key>
   RAZORPAY_KEY_ID=rzp_test_<your-test-key>
   RAZORPAY_KEY_SECRET=<your-test-secret>
   RAZORPAY_WEBHOOK_SECRET=<your-webhook-secret>
   ```
4. Ensure Supabase products are seeded (`node scripts/seed-supabase.mjs`) and sign in as a customer before placing a Test Mode order.
