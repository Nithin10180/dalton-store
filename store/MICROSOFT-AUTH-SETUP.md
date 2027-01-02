# Microsoft (Azure / Entra) OAuth Setup

DALTON uses Supabase's built-in **`azure`** OAuth provider with `email profile openid` scopes.

1. Open **Microsoft Entra admin center** (free tier) → **App registrations → New registration**.
2. **Name:** `DALTON Store`
3. **Supported account types:** Choose personal Microsoft accounts + organizational directory accounts (`common`) if desired, or single-tenant.
4. **Redirect URI (Web):**
   ```
   https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback
   ```
5. Under **Certificates & secrets**, create a **Client secret** and copy its **Value** immediately.
6. Under **API permissions**, ensure Microsoft Graph `openid`, `profile`, `email` are granted.
7. In **Supabase Dashboard → Authentication → Providers → Azure**:
   - Enable **Azure**.
   - Paste **Application (client) ID**, **Client Secret Value**, and optional Azure Tenant URL (`https://login.microsoftonline.com/common`).
8. Set `NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED=true` in `.env.local` / Vercel and rebuild.

> Note: Keep Microsoft accounts within free Entra tiers; do not enable paid Entra P1/P2 plans.
