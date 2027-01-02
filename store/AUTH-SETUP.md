# DALTON Authentication Setup Overview

DALTON uses **Supabase Auth** (`@supabase/ssr` + Next.js 15 App Router middleware) and keeps authentication completely separate from `PAYMENT_MODE`.

## Supported Authentication Methods
| Method | Env Flag | Current Status | Notes |
| --- | --- | --- | --- |
| Guest shopping | *(always on)* | ✅ Implemented & verified | Browsing, search, cart, wishlist, Smart Budget, Outfit & Gift builders |
| Email & password | *(Supabase project)* | 🟡 Awaiting SMTP / test user config | Full login, register, password strength, show/hide, resend confirm, forgot/reset |
| Google OAuth | `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | 🟡 Awaiting Google Cloud OAuth client | See [GOOGLE-AUTH-SETUP.md](./GOOGLE-AUTH-SETUP.md) |
| GitHub OAuth | `NEXT_PUBLIC_GITHUB_AUTH_ENABLED` | 🟡 Awaiting GitHub OAuth App | See [GITHUB-AUTH-SETUP.md](./GITHUB-AUTH-SETUP.md) |
| Microsoft Entra (Azure) | `NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED` | 🟡 Awaiting Entra App registration | See [MICROSOFT-AUTH-SETUP.md](./MICROSOFT-AUTH-SETUP.md) |
| Email Magic Link | `NEXT_PUBLIC_EMAIL_MAGIC_LINK_ENABLED` | 🟡 Awaiting free SMTP (Brevo) | See [SMTP-SETUP.md](./SMTP-SETUP.md) |
| Email 6-digit OTP | `NEXT_PUBLIC_EMAIL_OTP_ENABLED` | 🟡 Awaiting free SMTP (Brevo) | Uses Supabase Email OTP — **zero SMS/WhatsApp OTP** |
| Authenticator App TOTP MFA | `NEXT_PUBLIC_TOTP_MFA_ENABLED` | 🟡 Implemented behind flag | Managed at `/account/security` |
| Admin sign-in (`/admin/login`) | `public.user_roles` | 🟡 Awaiting first-admin UUID grant | Server-verified role only; zero hardcoded passwords or email allowlists |

## Important Security Rules
- Only configured providers (`NEXT_PUBLIC_*_ENABLED=true`) appear on `/account/login` and `/account/register`.
- Delivery phone numbers are stored as **unverified** profile/address data only — never used for login, OTP, or password recovery.
- All successful auth flows redirect through `/auth/callback` which triggers the idempotent guest cart/wishlist merge via `/api/account/merge-guest` (`mergeKey` + `public.idempotency_keys`). Demo orders never merge into connected accounts.
- Secrets (`SUPABASE_SECRET_KEY`, OAuth Client Secrets, SMTP keys) must **never** be committed to Git or prefixed with `NEXT_PUBLIC_`.
