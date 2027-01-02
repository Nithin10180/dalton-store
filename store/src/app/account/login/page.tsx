"use client";

import React, { Suspense, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, KeyRound, Mail, ShieldCheck, Sparkles } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { friendlyAuthError, isFlagEnabled, safeRedirectPath } from "@/lib/auth-ui";
import {
  AuthShell,
  GitHubIcon,
  GoogleIcon,
  MicrosoftIcon,
} from "@/components/AuthShell";
import { useAuth } from "@/components/AuthProvider";

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = safeRedirectPath(sp.get("next"));
  const errorCode = sp.get("error");
  const { refreshSession, mergeGuestForCurrentUser } = useAuth();

  const googleEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED);
  const githubEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GITHUB_AUTH_ENABLED);
  const microsoftEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_MICROSOFT_AUTH_ENABLED);
  const magicEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_EMAIL_MAGIC_LINK_ENABLED);
  const otpEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_EMAIL_OTP_ENABLED);

  const hasSocial = googleEnabled || githubEnabled || microsoftEnabled;

  const [mode, setMode] = useState<"password" | "magic" | "otp">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [status, setStatus] = useState<{ kind: "info" | "error" | "ok"; text: string } | null>(
    errorCode ? { kind: "error", text: friendlyAuthError(errorCode) } : null
  );
  const [unconfirmedEmail, setUnconfirmedEmail] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const busyRef = useRef(false);

  const startOAuth = async (provider: "google" | "github" | "azure") => {
    if (busyRef.current) return;
    setStatus(null);
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({
        kind: "info",
        text: "Connected sign-in is currently unavailable. Continue shopping as a guest anytime.",
      });
      return;
    }
    busyRef.current = true;
    setLoading(true);
    const options: {
      redirectTo: string;
      scopes?: string;
      queryParams?: Record<string, string>;
    } = {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
    };
    if (provider === "google") {
      options.scopes = "openid email profile";
      options.queryParams = { prompt: "select_account" };
    } else if (provider === "github") {
      options.scopes = "read:user user:email";
    } else if (provider === "azure") {
      options.scopes = "email profile openid";
    }
    const { error } = await client.auth.signInWithOAuth({ provider, options });
    if (error) {
      busyRef.current = false;
      setLoading(false);
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    setStatus(null);
    setUnconfirmedEmail(null);
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({
        kind: "info",
        text: "Account sign-in is currently unavailable on this local preview. You can continue shopping as a guest.",
      });
      return;
    }
    busyRef.current = true;
    setLoading(true);
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      busyRef.current = false;
      setLoading(false);
      if (error.message.toLowerCase().includes("email not confirmed")) {
        setUnconfirmedEmail(email.trim());
      }
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }

    // Check whether the user has a verified TOTP factor requiring AAL2 challenge
    const aal = await client.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null);
    if (aal?.data?.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") {
      const factors = await client.auth.mfa.listFactors().catch(() => null);
      const totp = factors?.data?.totp.find((f) => f.status === "verified");
      if (totp) {
        setMfaFactorId(totp.id);
        busyRef.current = false;
        setLoading(false);
        setStatus({
          kind: "info",
          text: "Enter the 6-digit code from your authenticator app to finish signing in.",
        });
        return;
      }
    }

    const uid = data.user?.id;
    await refreshSession();
    if (uid) await mergeGuestForCurrentUser(uid);
    router.push(nextPath);
    router.refresh();
  };

  const handleMfaVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mfaFactorId || busyRef.current) return;
    const client = createSupabaseBrowserClient();
    if (!client) return;
    busyRef.current = true;
    setLoading(true);
    const { error } = await client.auth.mfa.challengeAndVerify({
      factorId: mfaFactorId,
      code: mfaCode.replace(/\D/g, ""),
    });
    busyRef.current = false;
    setLoading(false);
    if (error) {
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }
    const user = await refreshSession();
    if (user) await mergeGuestForCurrentUser(user.id);
    router.push(nextPath);
    router.refresh();
  };

  const handleResendConfirm = async () => {
    if (!unconfirmedEmail) return;
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setLoading(true);
    const { error } = await client.auth.resend({
      type: "signup",
      email: unconfirmedEmail,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    setLoading(false);
    setStatus(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Verification link sent. Please check your inbox and spam folder." }
    );
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({ kind: "info", text: "Sign-in is currently unavailable. Continue as guest." });
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    setLoading(false);
    setStatus(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Check your email for your one-click DALTON sign-in link." }
    );
  };

  const handleEmailOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setLoading(true);
    if (!otpSent) {
      const { error } = await client.auth.signInWithOtp({
        email: email.trim(),
        options: { shouldCreateUser: false },
      });
      setLoading(false);
      if (error) {
        setStatus({ kind: "error", text: friendlyAuthError(error.message) });
        return;
      }
      setOtpSent(true);
      setStatus({ kind: "ok", text: "A 6-digit verification code has been sent to your email." });
      return;
    }
    const { data, error } = await client.auth.verifyOtp({
      email: email.trim(),
      token: otpCode.replace(/\D/g, ""),
      type: "email",
    });
    setLoading(false);
    if (error) {
      setStatus({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }
    await refreshSession();
    if (data.user) await mergeGuestForCurrentUser(data.user.id);
    router.push(nextPath);
    router.refresh();
  };

  return (
    <AuthShell
      eyebrow="DALTON Account"
      title="Welcome back to DALTON"
      subtitle="Sign in to sync your shopping bag, wishlist, saved addresses, and orders across devices."
    >
      {mfaFactorId ? (
        <form onSubmit={handleMfaVerify} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-[#fff9dd] p-3 text-xs font-bold text-[#4e3e08]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Two-step verification required
          </div>
          <label className="block text-xs font-bold">
            6-digit authenticator code
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              required
              value={mfaCode}
              onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
              placeholder="123456"
              className="mt-1 h-12 w-full rounded-xl border border-[#d5d6d0] px-4 text-center text-lg font-extrabold tracking-[0.35em]"
            />
          </label>
          <button
            type="submit"
            disabled={loading || mfaCode.length !== 6}
            className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
          >
            {loading ? "Verifying…" : "Verify and continue"}
          </button>
        </form>
      ) : (
        <>
          {hasSocial && (
            <div className="space-y-2.5">
              {googleEnabled && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void startOAuth("google")}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] transition-colors hover:border-[#191a16] hover:bg-[#fafaf7] disabled:opacity-50"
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
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] transition-colors hover:border-[#191a16] hover:bg-[#fafaf7] disabled:opacity-50"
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
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white px-4 text-sm font-bold text-[#191a16] transition-colors hover:border-[#191a16] hover:bg-[#fafaf7] disabled:opacity-50"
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

          {(magicEnabled || otpEnabled) && (
            <div className="mb-4 flex gap-1.5 rounded-xl bg-[#f4f4f1] p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setMode("password")}
                className={`flex-1 rounded-lg py-2 ${
                  mode === "password" ? "bg-white text-[#191a16] shadow-xs" : "text-[#5c5f58]"
                }`}
              >
                Password
              </button>
              {magicEnabled && (
                <button
                  type="button"
                  onClick={() => setMode("magic")}
                  className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-2 ${
                    mode === "magic" ? "bg-white text-[#191a16] shadow-xs" : "text-[#5c5f58]"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" /> Magic link
                </button>
              )}
              {otpEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setMode("otp");
                    setOtpSent(false);
                  }}
                  className={`inline-flex flex-1 items-center justify-center gap-1 rounded-lg py-2 ${
                    mode === "otp" ? "bg-white text-[#191a16] shadow-xs" : "text-[#5c5f58]"
                  }`}
                >
                  <KeyRound className="h-3.5 w-3.5" /> Email code
                </button>
              )}
            </div>
          )}

          {mode === "password" && (
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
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
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-bold">
                    Password
                  </label>
                  <Link
                    href="/account/forgot-password"
                    className="text-xs font-semibold text-[#5c5f58] hover:text-[#191a16] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1">
                  <input
                    id="login-password"
                    type={showPwd ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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
              </div>
              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] transition-colors hover:bg-[#ffce00] disabled:opacity-50"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          )}

          {mode === "magic" && (
            <form onSubmit={handleMagicLink} className="space-y-3.5">
              <label className="block text-xs font-bold">
                Email address
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
                />
              </label>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
              >
                <Mail className="h-4 w-4" />
                {loading ? "Sending…" : "Send magic sign-in link"}
              </button>
            </form>
          )}

          {mode === "otp" && (
            <form onSubmit={handleEmailOtp} className="space-y-3.5">
              <label className="block text-xs font-bold">
                Email address
                <input
                  type="email"
                  required
                  disabled={otpSent}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal disabled:bg-[#f4f4f1]"
                />
              </label>
              {otpSent && (
                <label className="block text-xs font-bold">
                  6-digit email code
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="000000"
                    className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-center text-base font-extrabold tracking-[0.3em]"
                  />
                </label>
              )}
              <button
                type="submit"
                disabled={loading}
                className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
              >
                {loading ? "Please wait…" : otpSent ? "Verify code" : "Send email code"}
              </button>
            </form>
          )}
        </>
      )}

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
          {unconfirmedEmail && (
            <button
              type="button"
              onClick={() => void handleResendConfirm()}
              className="font-extrabold underline"
            >
              Resend verification email
            </button>
          )}
        </div>
      )}

      <div className="mt-6 space-y-2.5 border-t border-[#efefec] pt-4 text-center text-xs">
        <p className="text-[#5c5f58]">
          New to DALTON?{" "}
          <Link
            href={`/account/register?next=${encodeURIComponent(nextPath)}`}
            className="font-extrabold text-[#191a16] underline underline-offset-2"
          >
            Create account
          </Link>
        </p>
        <Link
          href={nextPath === "/account" ? "/" : nextPath}
          className="inline-block font-semibold text-[#5c5f58] hover:text-[#191a16] hover:underline"
        >
          Continue as guest
        </Link>
      </div>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto my-6 h-96 max-w-4xl animate-pulse rounded-3xl bg-[#f6f6f3]" />
      }
    >
      <LoginInner />
    </Suspense>
  );
}
