"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Lock } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useStore } from "@/components/StoreProvider";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "/account";
  }
  return raw;
}

function LoginInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const nextPath = safeNext(sp.get("next"));
  const errorCode = sp.get("error");

  const { state } = useStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState(
    errorCode ? `Sign-in could not be completed (${errorCode}). Please try again.` : ""
  );
  const [loading, setLoading] = useState(false);

  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

  const mergeGuestOnce = async () => {
    if (state.cart.length === 0 && state.saved.length === 0) return;
    try {
      await fetch("/api/account/merge-guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cart: state.cart.map((l) => ({ sku: l.sku, quantity: l.quantity })),
          saved: state.saved,
        }),
      });
    } catch {
      // Never block navigation on optional merge error
    }
  };

  const handleGoogle = async () => {
    setStatus("");
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Supabase Auth is not configured. Continue browsing in demo mode.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    if (error) {
      setLoading(false);
      setStatus(error.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("");
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus(
        "Supabase Auth is not configured in this zero-key demo. Continue shopping and testing checkout as the device-only Demo Profile."
      );
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
      setStatus(error.message);
      return;
    }
    await mergeGuestOnce();
    router.push(nextPath);
    router.refresh();
  };

  return (
    <div className="mx-auto my-6 max-w-md rounded-3xl border border-[#e5e6e1] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <Lock className="h-4 w-4" />
        <span>Customer sign in</span>
      </div>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Welcome back</h1>
      <p className="mt-1 text-xs text-[#5c5f58]">
        Passwords are handled exclusively by Supabase Auth (never stored in browser storage,
        profiles, or logs). Previous demo orders never merge into connected accounts.
      </p>

      {/* Prioritize Google OAuth when configured */}
      {googleEnabled ? (
        <div className="mt-5">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="flex min-h-[46px] w-full items-center justify-center gap-2.5 rounded-xl border border-[#191a16] bg-white text-sm font-extrabold text-[#191a16] hover:bg-[#fff9dd] disabled:opacity-50"
          >
            Continue with Google
          </button>
          <p className="mt-2 text-center text-[11px] text-[#5c5f58]">
            Return straight to your shopping flow without creating another password.
          </p>
          <div className="my-4 flex items-center gap-2 text-[11px] font-bold uppercase text-[#787b74]">
            <span className="h-px flex-1 bg-[#e5e6e1]" />
            <span>or email</span>
            <span className="h-px flex-1 bg-[#e5e6e1]" />
          </div>
        </div>
      ) : (
        <p className="mt-4 rounded-xl border border-[#e5e6e1] bg-[#fafaf7] px-3 py-2 text-[11px] text-[#5c5f58]">
          Google sign-in is not yet enabled on this environment. Enable Google OAuth in
          Supabase &amp; Google Cloud Console, then set{" "}
          <code className="font-mono">NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true</code>.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <label className="block text-xs font-bold">
          Email address
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
        <label className="block text-xs font-bold">
          Password
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
        >
          {loading ? "Signing in…" : "Sign in with email"}
        </button>
      </form>

      {status && (
        <p role="status" className="mt-4 rounded-xl bg-[#fff9dd] p-3 text-xs font-semibold text-[#4e3e08]">
          {status}
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
        <Link href={`/account/register?next=${encodeURIComponent(nextPath)}`} className="underline underline-offset-2">
          Create account
        </Link>
        <Link href="/account/forgot-password" className="text-[#5c5f58] hover:underline">
          Forgot password?
        </Link>
      </div>
      <div className="mt-3 text-center">
        <Link href="/account" className="text-xs font-semibold text-[#5c5f58] hover:underline">
          Continue as guest / demo shopper
        </Link>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="mx-auto my-6 h-80 max-w-md animate-pulse rounded-3xl bg-[#f6f6f3]" />}>
      <LoginInner />
    </Suspense>
  );
}
