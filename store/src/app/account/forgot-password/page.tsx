"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Supabase Auth is not configured in offline demo mode.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/account/reset-password`,
    });
    setLoading(false);
    setStatus(
      error
        ? error.message
        : "If that email is registered and SMTP delivery is enabled, a reset link has been sent."
    );
  };

  return (
    <div className="mx-auto my-6 max-w-md rounded-3xl border border-[#e5e6e1] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <Mail className="h-4 w-4" />
        <span>Password recovery</span>
      </div>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-xs text-[#5c5f58]">
        Password resets use email only — delivery mobile numbers are unverified and never used
        for recovery.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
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
        <button
          type="submit"
          disabled={loading}
          className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
        >
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>

      {status && (
        <p role="status" className="mt-4 rounded-xl bg-[#fff9dd] p-3 text-xs font-semibold text-[#4e3e08]">
          {status}
        </p>
      )}

      <div className="mt-5 text-xs font-bold">
        <Link href="/account/login" className="underline underline-offset-2">
          Back to sign in
        </Link>
      </div>
    </div>
  );
}
