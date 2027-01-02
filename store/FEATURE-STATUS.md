# DALTON Feature Status Matrix (V3)

Legend:
- `✅` Implemented and verified
- `🟡` Implemented, awaiting external owner configuration
- `🔵` Functional local demonstration (isolated from real services)
- `⚪` Planned / deferred optional enhancement
- `❌` Failed or blocked

| Area | Feature | Status | Notes |
| --- | --- | --- | --- |
| Catalogue | 1,050 products, 21×50 depts, 290 groups, 1,843 SKUs, 1,050 WebP SHA-256 verified | ✅ | `DLT-101`–`DLT-200` strictly unpublished |
| Navigation | `CategoryRail`, Mega Menu, `/categories` directory, 8-slide Hero Campaign | ✅ | Tested across desktop/tablet/mobile |
| Brand Logo | `Dragonite-Pixel-48.gif` transparent pixelated animated logo | ✅ | Preserved untouched (`image-rendering: pixelated`) |
| Shell Tools | `Ctrl+K` Command Palette, Coupon Unlock Radar (w/ net delta), Quick Bag Drawer, Compare Tray, Dark Mode | ✅ | Verified in light & dark mode |
| Search | Indian currency parsing (`₹50,000`, `50k`, `1 lakh`, ranges, inline sizes), typo tolerance, autocomplete | ✅ | Verified by unit + E2E tests |
| Auth Core | SSR `src/middleware.ts`, `/api/auth/session`, session-aware `HeaderAccountMenu`, idempotent guest merge | ✅ / 🟡 | Local flows & helpers verified; live OAuth awaits credentials |
| Auth Providers | Google, GitHub, Microsoft (`azure`), Email Magic Link, Email OTP, TOTP MFA | 🟡 | All behind independent `NEXT_PUBLIC_*_ENABLED` flags |
| Free SMTP | Brevo setup guide + 9 branded HTML email templates (`supabase/email-templates/`) | 🟡 | Awaiting owner Brevo SMTP setup in Supabase |
| Database | Supabase Free project (`hagmbwjyrukmxqziwywx`), **39 RLS-enabled tables** (`0001`–`0006`) | 🟡 | Ref tables seeded (21/3/9); 1,050 products await `SUPABASE_SECRET_KEY` |
| Admin | `/admin/login` (`public.user_roles`), dashboard KPIs, AOV, category/coupon charts, CSV export, review moderation, support | 🔵 / 🟡 | Local demo admin isolated; connected role awaits UUID grant |
| Payments | `PAYMENT_MODE=demo` simulated success/failure/pending/COD + `razorpay_test` frontend & server HMAC/webhook routes | 🔵 / 🟡 | Live `rzp_live_*` rejected; Test Mode awaits `rzp_test_*` keys |
| Confirmation | Distinct paid/pending/failed/COD/cancelled banners, animated checkmark, fulfilment stepper, HTML receipt | ✅ | Verified in E2E & keyboard checkout |
| Shopping UX | Cart item checkboxes/selective checkout, compare Differences Only, WhatsApp share, fullscreen lightbox, alerts, Q&A, helpful review votes, gift wrap/note, exchange/replacement options | ✅ | Zero fake reviews or answers |
| Smart Features | `/smart-budget`, `DALTON Assist`, Visual Image Search (client RGB tone), `/complete-your-look`, `/gift-finder`, explained recommendations | 🔵 / ✅ | Zero paid AI APIs; honest retrieval & colour-tone notices |
| Notifications & Rewards | `/notifications` centre, prefs, read/unread, delete; `DALTON Rewards` tiers (Bronze–Platinum) & duplicate-safe ledger | 🔵 / ✅ | Non-cash demo loyalty program |
| Offline Python ML | `store/ml/` (`tfidf_similarity.py`, `demo_analytics.py`) | 🟡 | Reproducible scripts written; optional offline run (not required on Vercel) |
| Responsive | 12-width full-page + 17-width V3 sweep (`320` to `2560 px`), cold 360px transfer budget `2.24 MB` | ✅ | Zero horizontal overflow |
| Live External Auth/Payment E2E | Real Google/GitHub/Microsoft login, Brevo delivery, live Razorpay Test modal | ⚪ | Pending external owner credentials |
