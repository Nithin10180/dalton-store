"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { UserPlus } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

function safeNext(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\")) {
    return "/account";
  }
  return raw;
}

function RegisterInner() {
  const sp = useSearchParams();
  const nextPath = safeNext(sp.get("next"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

  const handleGoogle = async () => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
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
        "Supabase Auth is not configured in this zero-key demo. Add keys in .env.local to test connected signup."
      );
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
      },
    });
    setLoading(false);
    setStatus(
      error
        ? error.message
        : "Registration submitted. New accounts always default to customer. Note: Supabase built-in email has strict delivery limits; use authorised team addresses or custom SMTP."
    );
  };

  return (
    <div className="mx-auto my-6 max-w-md rounded-3xl border border-[#e5e6e1] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <UserPlus className="h-4 w-4" />
        <span>Create customer account</span>
      </div>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Join DALTON</h1>
      <p className="mt-1 text-xs text-[#5c5f58]">
        Public registration creates a customer account only. Admin access is never available via
        public signup. Zero SMS/OTP login is used.
      </p>

      {googleEnabled && (
        <div className="mt-5">
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[#191a16] bg-white text-sm font-extrabold text-[#191a16] hover:bg-[#fff9dd]"
          >
            Continue with Google
          </button>
          <div className="my-4 flex items-center gap-2 text-[11px] font-bold uppercase text-[#787b74]">
            <span className="h-px flex-1 bg-[#e5e6e1]" />
            <span>or email</span>
            <span className="h-px flex-1 bg-[#e5e6e1]" />
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
        <label className="block text-xs font-bold">
          Full name
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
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
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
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
        <p role="status" className="mt-4 rounded-xl bg-[#fff9dd] p-3 text-xs font-semibold text-[#4e3e08]">
          {status}
        </p>
      )}

      <div className="mt-5 flex items-center justify-between text-xs font-bold">
        <Link href={`/account/login?next=${encodeURIComponent(nextPath)}`} className="underline underline-offset-2">
          Already have an account?
        </Link>
        <Link href="/" className="text-[#5c5f58] hover:underline">
          Back to store
        </Link>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="mx-auto my-6 h-80 max-w-md animate-pulse rounded-3xl bg-[#f6f6f3]" />}>
      <RegisterInner />
    </Suspense>
  );
}
