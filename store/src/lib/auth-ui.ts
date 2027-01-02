export function safeRedirectPath(raw: string | null | undefined, fallback = "/account"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return fallback;
  }
  if (/^\/https?:/i.test(trimmed)) return fallback;
  return trimmed;
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
  color: string;
  checks: {
    length: boolean;
    upperLower: boolean;
    number: boolean;
    symbol: boolean;
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const checks = {
    length: password.length >= 8,
    upperLower: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  if (password.length < 8) {
    return { score: 0, label: "Too short", color: "#9c3036", checks };
  }
  const score = (
    (checks.length ? 1 : 0) +
    (checks.upperLower ? 1 : 0) +
    (checks.number ? 1 : 0) +
    (checks.symbol ? 1 : 0)
  ) as 1 | 2 | 3 | 4;
  if (score === 1) return { score, label: "Weak", color: "#c2410c", checks };
  if (score === 2) return { score, label: "Fair", color: "#b38c00", checks };
  if (score === 3) return { score, label: "Good", color: "#1d6d4d", checks };
  return { score, label: "Strong", color: "#13724c", checks };
}

export function extractFirstName(displayName: string | null | undefined, email?: string | null): string {
  const clean = (displayName ?? "").trim();
  if (clean) return clean.split(/\s+/)[0]!.slice(0, 24);
  if (email) return (email.split("@")[0] ?? "Account").slice(0, 24);
  return "Account";
}

export function getUserInitials(displayName: string | null | undefined, email?: string | null): string {
  const clean = (displayName ?? "").trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
  }
  return (email ?? "DA").slice(0, 2).toUpperCase();
}

export function friendlyAuthError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "Incorrect email or password. Please double-check and try again.";
  }
  if (lower.includes("email not confirmed")) {
    return "Please verify your email address before signing in. You can resend the confirmation link below.";
  }
  if (lower.includes("already registered") || lower.includes("user already exists")) {
    return "An account with this email already exists. Try signing in instead.";
  }
  if (lower.includes("rate limit") || lower.includes("too many")) {
    return "Too many attempts right now. Please wait a moment before trying again.";
  }
  if (lower.includes("access_denied") || lower.includes("cancelled") || lower.includes("canceled")) {
    return "Sign-in was cancelled. You can continue shopping as a guest anytime.";
  }
  if (lower.includes("missing_code")) {
    return "Sign-in link was incomplete or expired. Please request a fresh one.";
  }
  if (lower.includes("auth_callback_failed")) {
    return "We could not complete your sign-in session. Please try again.";
  }
  if (lower.includes("auth_unconfigured")) {
    return "Account sign-in is currently unavailable. You can continue as a guest shopper.";
  }
  return raw;
}

export function isFlagEnabled(flag: string | undefined): boolean {
  return (flag ?? "false").trim().toLowerCase() === "true";
}
