# DALTON Store — Portfolio E-Commerce Platform

A mobile-first, fully responsive Indian e-commerce platform built with **Next.js 15 App Router**, **React 19**, **strict TypeScript**, **Tailwind CSS v4**, and **Supabase Auth & Postgres** (free tier).

- **GitHub repository:** https://github.com/Nithin10180/dalton-store
- **Vercel Root Directory:** `store` (relative to the Git repository root)
- **Catalogue:** `1,050` products · `21` departments × `50` · `290` subcategories · `1,843` unique SKUs · `1,050` local WebP photos (SHA-256 verified)
- **Monthly Cost:** `₹0 / $0` (runs completely offline in `PAYMENT_MODE=demo` with zero credentials)

## Key Features
- **Full responsive shopping experience** across `320 px` to `2560 px`, light & dark mode (`html.dalton-dark`), preserved **Dragonite pixel-art animated logo** (`Dragonite-Pixel-48.gif`), `CategoryRail`, desktop mega menu, `/categories` directory, and 8-slide interactive hero banner.
- **Discovery & utilities:** `Ctrl+K` Command Palette, Indian currency search parsing (`₹50,000`, `50k`, `1 lakh`, ranges, inline sizes), typo tolerance, Coupon Unlock Radar with **net-savings delta**, Quick Bag drawer, Compare Tray + Differences Only, Visual Image Search (lightweight offline colour-tone matching), and **DALTON Assist** floating catalogue-grounded helper.
- **Smart builders:** `/smart-budget`, `/complete-your-look`, `/gift-finder`, and editable Desk Reset / Match Day / Yoga Corner kits.
- **Account, Security & Loyalty:** Multi-provider Supabase Auth (`Google`, `GitHub`, `Microsoft/Azure`, Email/Password, optional Magic Link & Email OTP, optional TOTP MFA at `/account/security`) behind independent flags, SSR `src/middleware.ts`, idempotent guest cart/wishlist merge, `/notifications`, **DALTON Rewards** (non-cash demo tiers Bronze–Platinum), and isolated `/admin` analytics with CSV export.
- **Payments:** Offline simulated checkout (`PAYMENT_MODE=demo`) supporting success, failure, pending, retry, and Cash on Delivery (payment due). Server-verified **Razorpay Test Mode** (`PAYMENT_MODE=razorpay_test`) wired in `checkout/page.tsx` and API routes; `rzp_live_*` keys strictly rejected.
- **Optional offline ML:** `store/ml/` Python scripts (TF-IDF similarity + isolated synthetic RFM/market-basket analytics).

## Quick Start (Windows PowerShell)
```powershell
cd DALTON\store
npm install
Copy-Item .env.example .env.local -Force   # optional; defaults to PAYMENT_MODE=demo
npm run dev
```
Open `http://localhost:3000`.

Production build & preview:
```powershell
npm run build
npm run start -- -p 3107 -H 127.0.0.1
```

## Documentation Index
- [BUILD-STATUS.md](./BUILD-STATUS.md) · [TEST-REPORT.md](./TEST-REPORT.md) · [FEATURE-STATUS.md](./FEATURE-STATUS.md) · [IMPLEMENTATION-CHECKLIST.md](./IMPLEMENTATION-CHECKLIST.md)
- [AUTH-SETUP.md](./AUTH-SETUP.md) · [GOOGLE-AUTH-SETUP.md](./GOOGLE-AUTH-SETUP.md) · [GITHUB-AUTH-SETUP.md](./GITHUB-AUTH-SETUP.md) · [MICROSOFT-AUTH-SETUP.md](./MICROSOFT-AUTH-SETUP.md) · [SMTP-SETUP.md](./SMTP-SETUP.md)
- [DATABASE-SETUP.md](./DATABASE-SETUP.md) · [RAZORPAY-SETUP.md](./RAZORPAY-SETUP.md) · [AI-ML-DOCUMENTATION.md](./AI-ML-DOCUMENTATION.md)
- [DEPLOYMENT.md](./DEPLOYMENT.md) · [COST-REPORT.md](./COST-REPORT.md) · [ARCHITECTURE.md](./ARCHITECTURE.md)
