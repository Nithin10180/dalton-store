# GitHub OAuth Setup (Supabase Free Project)

1. Open GitHub **Settings → Developer settings → OAuth Apps → New OAuth App**.
2. Set:
   - **Application name:** `DALTON Store`
   - **Homepage URL:** `http://localhost:3000` (or your Vercel URL)
   - **Authorization callback URL:**
     ```
     https://hagmbwjyrukmxqziwywx.supabase.co/auth/v1/callback
     ```
3. Copy **Client ID** and generate a **Client Secret**.
4. In **Supabase Dashboard → Authentication → Providers → GitHub**:
   - Toggle **Enable Sign in with GitHub**.
   - Paste **Client ID** and **Client Secret**.
5. DALTON requests only `read:user user:email` scopes (never repo/org write access).
6. Ensure `http://localhost:3000/auth/callback`, `http://127.0.0.1:3107/auth/callback`, and your Vercel `/auth/callback` are allowlisted in Supabase URL Configuration.
7. Set `NEXT_PUBLIC_GITHUB_AUTH_ENABLED=true` in `.env.local` / Vercel and restart.
