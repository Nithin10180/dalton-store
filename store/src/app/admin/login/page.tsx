"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Shield, ShieldCheck } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { friendlyAuthError, isFlagEnabled } from "@/lib/auth-ui";
import { AuthShell, GitHubIcon, GoogleIcon } from "@/components/AuthShell";
import { useAuth } from "@/components/AuthProvider";

export default function AdminLoginPage() {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const busyRef = useRef(false);

  const googleEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED);
  const githubEnabled = isFlagEnabled(process.env.NEXT_PUBLIC_GITHUB_AUTH_ENABLED);

  const handleOAuth = async (provider: "google" | "github") => {
    if (busyRef.current) return;
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Connected admin authentication is not active in this environment.");
      return;
    }
    busyRef.current = true;
    setLoading(true);
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/admin` },
    });
    if (error) {
      busyRef.current = false;
      setLoading(false);
      setStatus(friendlyAuthError(error.message));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busyRef.current) return;
    setStatus("");
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Connected admin authentication is not active in this local preview.");
      return;
    }
    busyRef.current = true;
    setLoading(true);
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      busyRef.current = false;
      setLoading(false);
      setStatus(friendlyAuthError(error.message));
      return;
    }

    const aal = await client.auth.mfa.getAuthenticatorAssuranceLevel().catch(() => null);
    if (aal?.data?.nextLevel === "aal2" && aal.data.currentLevel !== "aal2") {
      const factors = await client.auth.mfa.listFactors().catch(() => null);
      const totp = factors?.data?.totp.find((f) => f.status === "verified");
      if (totp) {
        setMfaFactorId(totp.id);
        busyRef.current = false;
        setLoading(false);
        return;
      }
    }

    await refreshSession();
    router.push("/admin");
    router.refresh();
  };

  const handleMfa = async (e: React.FormEvent) => {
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
      setStatus(friendlyAuthError(error.message));
      return;
    }
    await refreshSession();
    router.push("/admin");
    router.refresh();
  };

  return (
    <AuthShell
      variant="admin"
      eyebrow="Restricted Access"
      title="DALTON Admin Sign In"
      subtitle="Only individually provisioned accounts with an active administrator role may sign in. Public registration is disabled."
    >
      {mfaFactorId ? (
        <form onSubmit={handleMfa} className="space-y-4">
          <p className="flex items-center gap-2 rounded-xl bg-[#fff9dd] p-3 text-xs font-bold text-[#4e3e08]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Enter your authenticator app code
          </p>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            value={mfaCode}
            onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="h-12 w-full rounded-xl border border-[#d5d6d0] text-center text-lg font-extrabold tracking-[0.35em]"
          />
          <button
            type="submit"
            disabled={loading || mfaCode.length !== 6}
            className="min-h-[46px] w-full rounded-xl bg-[#191a16] text-sm font-extrabold text-white disabled:opacity-50"
          >
            {loading ? "Verifying…" : "Verify admin session"}
          </button>
        </form>
      ) : (
        <>
          {(googleEnabled || githubEnabled) && (
            <div className="mb-4 space-y-2.5">
              {googleEnabled && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleOAuth("google")}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white text-sm font-bold text-[#191a16] hover:bg-[#fafaf7]"
                >
                  <GoogleIcon />
                  Continue with Google
                </button>
              )}
              {githubEnabled && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleOAuth("github")}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#d5d6d0] bg-white text-sm font-bold text-[#191a16] hover:bg-[#fafaf7]"
                >
                  <GitHubIcon />
                  Continue with GitHub
                </button>
              )}
              <div className="flex items-center gap-3 text-[11px] font-bold uppercase text-[#666962]">
                <span className="h-px flex-1 bg-[#e5e6e1]" />
                <span>OR</span>
                <span className="h-px flex-1 bg-[#e5e6e1]" />
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <label className="block text-xs font-bold">
              Administrator email
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
              />
            </label>
            <div>
              <label htmlFor="admin-pwd" className="block text-xs font-bold">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="admin-pwd"
                  type={showPwd ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white pl-3.5 pr-11 text-sm font-normal"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? "Hide password" : "Show password"}
                  className="absolute right-1.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-[#5c5f58]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#191a16] text-sm font-extrabold text-white hover:bg-[#33342c] disabled:opacity-50"
            >
              <Shield className="h-4 w-4" />
              {loading ? "Verifying role…" : "Sign in to admin"}
            </button>
          </form>
        </>
      )}

      {status && (
        <p role="alert" className="mt-4 rounded-xl bg-[#fff4f4] p-3 text-xs font-bold text-[#9c3036]">
          {status}
        </p>
      )}

      <div className="mt-6 flex justify-between border-t border-[#efefec] pt-4 text-xs font-semibold text-[#5c5f58]">
        <Link href="/" className="hover:underline">
          Return to storefront
        </Link>
        <Link href="/account/login" className="hover:underline">
          Customer sign in
        </Link>
      </div>
    </AuthShell>
  );
}
