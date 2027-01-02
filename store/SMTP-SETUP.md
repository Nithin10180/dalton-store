# Free SMTP Setup (Brevo) & Email Templates

Supabase's built-in email sender is strictly rate-limited and intended only for team-authorized addresses. For public email confirmation, password reset, Magic Link, or Email OTP, configure a free-tier SMTP provider (such as **Brevo** — 300 emails/day free tier, no credit card required).

## 1. Configure Brevo (Free Tier)
1. Create a free account at [brevo.com](https://www.brevo.com/).
2. Verify your sender email address inside **Senders, Domains & Dedicated IPs**.
3. Create an **SMTP key** under **SMTP & API**.

## 2. Configure Supabase Dashboard (never in frontend code!)
Open **Supabase → Authentication → SMTP Settings → Enable Custom SMTP**:
- **Host:** `smtp-relay.brevo.com`
- **Port:** `587`
- **Username:** your Brevo login email
- **Password:** your Brevo SMTP key
- **Sender email:** your verified sender address
- **Sender name:** `DALTON Store`

## 3. Branded DALTON HTML Templates
Paste these templates (located under `store/supabase/email-templates/`) into Supabase Auth Email Templates:
- `welcome.html` — Welcome onboarding message
- `confirm-signup.html` — Confirm Signup template
- `reset-password.html` — Reset Password template
- `magic-link.html` — Magic Link / Email OTP template
- `email-change.html` — Change Email Address template

Transactional templates (`order-confirmation.html`, `payment-confirmation.html`, `return-update.html`, `refund-status.html`) are stored separately for future server-side transactional dispatch.

## 4. Enable Optional Passwordless Flags
Only after verifying SMTP delivery to your own test inbox:
```env
NEXT_PUBLIC_EMAIL_MAGIC_LINK_ENABLED=true
NEXT_PUBLIC_EMAIL_OTP_ENABLED=true
```
