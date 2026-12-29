# DALTON — Mobile-First Indian E-Commerce Demo

A mobile-first Indian e-commerce portfolio project featuring **1,050 products across 21 departments**, budget shopping, editable bundles, coupon recommendations, order history, simulated checkout, and optional Supabase Auth/Postgres + Razorpay Test Mode scaffolding.

- **Self-contained application & Vercel Root Directory:** `store/`
- **Default local mode:** `PAYMENT_MODE=demo` (runs with zero credentials and zero real money or shipping)
- **Live Supabase project connected (Free plan, Mumbai `ap-south-1`):** `dalton-store` (`RLS` enabled on all 31 tables)

## Quick Start (Windows PowerShell)

```powershell
Set-Location "store"
npm install
npm run dev -- -p 3107
```

Open `http://127.0.0.1:3107`.

## Documentation

- [store/README.md](store/README.md) — setup commands, scripts, modes, Vercel notes, and commercial readiness checklist
- [store/ARCHITECTURE.md](store/ARCHITECTURE.md) — directory layout, integer-paise pricing parity, and security boundaries
- [store/TEST-REPORT.md](store/TEST-REPORT.md) — starter tests, unit tests, live Supabase RLS probes, and 10-width Playwright results
- [store/BUILD-STATUS.md](store/BUILD-STATUS.md) — verified vs pending external credential steps
- [store/supabase/ADMIN-SETUP.md](store/supabase/ADMIN-SETUP.md) — Google OAuth redirect setup, byte-exact 1,050-product import, and owner-only admin grant/revoke procedure
