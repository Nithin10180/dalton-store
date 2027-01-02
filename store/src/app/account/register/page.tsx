"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Eye, EyeOff } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  evaluatePasswordStrength,
  friendlyAuthError,
  isFlagEnabled,
  safeRedirectPath,
} from "@/lib/auth-ui";
import {
  AuthShell,
  GitHubIcon,
  GoogleIcon,
  MicrosoftIcon,
} from "@/components/AuthShell";

function RegisterInner() {
  const sp = useSearchParams();
  const nextPath = safeRedirectPath(sp.get("next"));

  const googleEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED);
  const githubEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GITHUB_AUTH_ENABLED);
  const microsoftEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED);
  const hasSocial = googleEnabled || githubEnabled || microsoftEnabled;

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [status, setStatus] = useState<{ kind: "info" | "error" | "ok"; text: string } | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const busyRef = useRef(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const startOAuth = async (provider: "google" | "github" | "azure") => {
    if (busyRef.current) return;
    const client = createSupabaseBrowserClient();
    if (!client) return;
    busyRef.current = true;
    setLoading(true);
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        scopes:
          provider === "google"
            ? "openid email profile"
            : provider === "github"
              ? "read:user user:email"
              : "email profile openid",
      },
    });
    if (error) {
      busyRef.current = false;
      setLoading(false);
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    setStatus(null);

    if (name.trim().length < 2) {
      setStatus({ kind: "error", text: "Please enter your full name." });
      return;
    }
    if (password.length < 8) {
      setStatus({ kind: "error", text: "Password must be at least 8 characters long." });
      return;
    }
    if (password !== confirmPassword) {
      setStatus({ kind: "error", text: "Passwords do not match. Please re-enter them." });
      return;
    }

    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({
        kind: "info",
        text: "Account registration is currently unavailable on this local preview. You can continue shopping as a guest.",
      });
      return;
    }
    busyRef.current = true;
    setLoading(true);
    const { error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { display_name: name.trim(), full_name: name.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    busyRef.current = false;
    setLoading(false);
    if (error) {
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }
    setRegisteredEmail(email.trim());
    setStatus({
      kind: "ok",
      text: "Account created! Check your email inbox to confirm your address before signing in.",
    });
  };

  const handleResend = async () => {
    if (!registeredEmail) return;
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setLoading(true);
    const { error } = await client.auth.resend({
      type: "signup",
      email: registeredEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    setLoading(false);
    setStatus(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Confirmation email resent." }
    );
  };

  return (
    <AuthShell
      eyebrow="Create Account"
      title="Join DALTON"
      subtitle="Create a free customer account for synced bags, wishlists, saved kits, and order history."
    >
      {hasSocial && (
        <div className="space-y-2.5">
          {googleEnabled && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void startOAuth("google")}
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] hover:border-[#191a16] hover:bg-[#fafaf7]"
            >
              <GoogleIcon />
              Continue with Google
            </button>
          )}
          {githubEnabled && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void startOAuth("github")}
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] hover:border-[#191a16] hover:bg-[#fafaf7]"
            >
              <GitHubIcon />
              Continue with GitHub
            </button>
          )}
          {microsoftEnabled && (
            <button
              type="button"
              disabled={loading}
              onClick={() => void startOAuth("azure")}
              className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] hover:border-[#191a16] hover:bg-[#fafaf7]"
            >
              <MicrosoftIcon />
              Continue with Microsoft
            </button>
          )}
          <div className="my-4 flex items-center gap-3 text-[11px] font-bold uppercase tracking-wider text-[#666962]">
            <span className="h-px flex-1 bg-[#e5e6e1]" />
            <span>OR</span>
            <span className="h-px flex-1 bg-[#e5e6e1]" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <label className="block text-xs font-bold">
          Full name
          <input
            type="text"
            required
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
          />
        </label>
        <label className="block text-xs font-bold">
          Email address
          <input
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
          />
        </label>
        <div>
          <label htmlFor="reg-password" className="block text-xs font-bold">
            Password
          </label>
          <div className="relative mt-1">
            <input
              id="reg-password"
              type={showPwd ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white pl-3.5 pr-11 text-sm font-normal"
            />
            <button
              type="button"
              onClick={() => setShowPwd((v) => !v)}
              aria-label={showPwd ? "Hide password" : "Show password"}
              className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#5c5f58] hover:bg-[#f4f4f1]"
            >
              {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          {password.length > 0 && (
            <div className="mt-2 space-y-1.5">
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4].map((step) => (
                  <span
                    key={step}
                    className="h-1.5 flex-1 rounded-full bg-[#e5e6e1]"
                    style={{
                      backgroundColor: strength.score >= step ? strength.color : undefined,
                    }}
                  />
                ))}
                <span className="text-[10.5px] font-bold" style={{ color: strength.color }}>
                  {strength.label}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1 text-[10.5px] text-[#5c5f58]">
                {[
                  ["8+ characters", strength.checks.length],
                  ["Upper & lower case", strength.checks.upperLower],
                  ["Includes number", strength.checks.number],
                  ["Includes symbol", strength.checks.symbol],
                ].map(([label, ok]) => (
                  <span
                    key={String(label)}
                    className={`inline-flex items-center gap-1 ${ok ? "font-bold text-[#13724c]" : ""}`}
                  >
                    <Check className="h-3 w-3" /> {label}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
        <label className="block text-xs font-bold">
          Confirm password
          <input
            type={showPwd ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Re-enter your password"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
        >
          {loading ? "Creating account…" : "Create account"}
        </button>
      </form>

      {status && (
        <div
          role={status.kind === "error" ? "alert" : "status"}
          className={`mt-4 space-y-2 rounded-xl p-3 text-xs font-semibold ${
            status.kind === "error"
              ? "bg-[#fff4f4] text-[#9c3036]"
              : status.kind === "ok"
                ? "bg-[#eaf6ef] text-[#13724c]"
                : "bg-[#fff9dd] text-[#4e3e08]"
          }`}
        >
          <p>{status.text}</p>
          {registeredEmail && (
            <button type="button" onClick={() => void handleResend()} className="font-extrabold underline">
              Resend verification email
            </button>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-[#efefec] pt-4 text-xs font-bold">
        <Link
          href={`/account/login?next=${encodeURIComponent(nextPath)}`}
          className="underline underline-offset-2"
        >
          Already have an account? Sign in
        </Link>
        <Link href="/" className="text-[#5c5f58] hover:underline">
          Continue as guest
        </Link>
      </div>
    </AuthShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-6 h-96 max-w-4xl animate-pulse rounded-3xl bg-[#f6f6f3]" />
      }
    >
      <RegisterInner />
    </Suspense>
  );
}
