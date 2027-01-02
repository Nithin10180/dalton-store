# Google OAuth Setup (Supabase Free Project)

## 1. Existing Supabase Project Callback
- **Supabase project ref:** `hagmbwjyrukmxqziwywx`
- **Google Authorised Redirect URI (paste into Google Cloud Console):**
  ```
  https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback
  ```
*(Do NOT confuse this with your Next.js `/auth/callback` URL below.)*

## 2. Google Cloud Console Setup (₹0 / Free)
1. Open [Google Cloud Console](https://console.cloud.google.com/) → **Google Auth Platform**.
2. Configure **OAuth consent screen** (`External`), app name **DALTON Store**, support email, and test users while in Testing mode.
3. Scopes requested: `openid`, `email`, `profile` ONLY (never request Gmail/Drive/Calendar).
4. Create **OAuth Client ID** → **Web application**.
5. **Authorised JavaScript origins:**
   - `http://localhost:3000`
   - `http://127.0.0.1:3107`
   - `https://<your-actual-vercel-domain>`
6. **Authorised redirect URI:** `https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback`
7. Copy the **Client ID** and **Client Secret**.

## 3. Supabase Dashboard Configuration
1. **Authentication → Providers → Google** → Enable.
2. Paste Google **Client ID** and **Client Secret** (never place secret in `.env.local` or Git).
3. **Authentication → URL Configuration → Redirect URLs** → Add:
   - `http://localhost:3000/auth/callback`
   - `http://127.0.0.1:3107/auth/callback`
   - `https://<your-actual-vercel-domain>/auth/callback`

## 4. Enable in DALTON
In `store/.env.local` and Vercel Environment Variables:
```env
NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true
```
Rebuild/restart DALTON and test signing in from `/account/login`.
