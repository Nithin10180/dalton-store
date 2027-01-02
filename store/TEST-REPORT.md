# DALTON Test Report (V3)

All tests executed locally on Windows against the production Next.js 15 build (`PAYMENT_MODE=demo`, zero live payments, zero external emails sent).

## Automated Test Matrix
| Suite | Command | Result | Key Verified Checks |
| --- | --- | --- | --- |
| Starter integrity | `node --test reference/check.test.mjs` (`DALTON/`) | ✅ **9/9 passed** (`26.7s`) | 1,050 products, 21×50 depts, SHA-256 WebPs, Razorpay HMAC & capture guards |
| TypeScript | `npm run typecheck` | ✅ **0 errors** | Strict mode across all 44 routes & new V3 libs |
| ESLint | `npm run lint` | ✅ **0 errors, 0 warnings** | Clean React/Next rules (removed unused imports) |
| Unit tests | `npm run test:unit` | ✅ **28/28 passed** (`5.1s`) | Pricing (`DLT-032×2` = ₹998 misses `DALTON10` by ₹1; `+DLT-054` = ₹1,977.30; `DLT-008 + WORK500` = ₹38,490), SHA-256 WebPs, HMAC/webhook mocks, Indian currency search (`₹50,000`, `50k`, `1 lakh`, ranges, `size XL`, `size 6`), auth flags, password strength, open-redirect protection, duplicate-safe rewards ledger (`₹2,197` → `42 pts`), Smart Budget cap, Dalton Assist retrieval, explained recs |
| Production build | `npm run build` | ✅ **Passed** (`16.9s` compile) | 40 static pages + dynamic SSR APIs + `middleware.ts` |
| Playwright E2E | `npm run test:e2e` (all 8 specs) | ✅ **14/14 passed** | API smoke, hero banner rotation/clicks, rail paging, category directory & search, offers/coupons, Quick View, Dragonite pixel logo, full checkout/resize/reload/receipt/reorder/cancel/`WORK500`/COD journey, keyboard-only checkout, cold 360px transfer (`2.24 MB`), Command Palette, Coupon Unlock Radar net-delta, Quick Bag, Compare Tray, Dark Mode, Smart Budget, Outfit Builder, Gift Finder, Dalton Assist, Visual Search, Auth UI copy hygiene, Notifications, Security, Cart checkboxes, Account Rewards, **12-width full-page + 17-width V3 responsive sweep (`320`–`2560 px`)** |

## Defects Discovered & Fixed During Verification
1. **Whole-₹100 reward rounding:** `Math.floor((2197 / 100) * 2)` returned `43` instead of `42`; fixed in `src/lib/rewards.ts` to floor whole ₹100 increments first.
2. **Cold 360px JS budget regression:** Eagerly importing `@supabase/ssr`, `DaltonAssist`, and `VisualSearchModal` raised transfer to `2.51 MB` (`791 KB` JS). Fixed via dynamic `@supabase/ssr` import in `AuthProvider.tsx` and `LazyShellWidgets.tsx` (`ssr: false`), bringing transfer down to **`2.24 MB` (`516 KB` JS)**.
3. **Smart Budget sensitivity & substring bug:** `"Light Flow Tampons"` matched `"desk lamp or stand"` via `"light"`, and `"Padded Envelope"` matched `"pad"`. Excluded `isSensitiveProduct(p)` across all Smart Budget pools and tightened whole-word slot keywords — verified in refreshed screenshots (`Switch 68 Mechanical Keyboard` + `Mesh Organiser` = `₹2,248.20` after `DALTON10`).
4. **Test selector updates:** Aligned `flows.spec.ts`, `keyboard-and-budget.spec.ts`, `unique-features.spec.ts`, and `v3-features.spec.ts` with updated confirmation headings, selective checkout button labels, net-delta coupon text, and scoped search result locator.

## Screenshots Reviewed
- `docs/screenshots/login-1366x768.png` — split yellow/white DALTON account UI (zero env-var leakage)
- `docs/screenshots/smart-budget-1366x768.png` — light mode Smart Budget (real desk combo after sensitivity fix)
- `docs/screenshots/smart-budget-dark-1366x768.png` — dark mode charcoal/yellow Smart Budget (crisp contrast)
- `docs/screenshots/home-v3-390x844.png` — mobile hero, camera visual search icon, CategoryRail, Dalton Assist launcher above bottom nav

## Unverified / Pending External Integration Tests (⚪)
- Live OAuth login round-trips (Google, GitHub, Microsoft Entra) — require owner-created OAuth client apps.
- Live Brevo SMTP email delivery (confirm, reset, Magic Link, Email OTP) — requires owner SMTP credentials.
- Live Razorpay Test Mode modal capture & webhook delivery — requires `rzp_test_*` keys and seeded Supabase catalogue (`SUPABASE_SECRET_KEY`).
- Multi-customer live RLS isolation & admin UUID grant tests — require seeded Supabase products and two provisioned Auth test accounts.
