"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Mail } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { friendlyAuthError } from "@/lib/auth-ui";
import { AuthShell } from "@/components/AuthShell";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<{ kind: "error" | "ok" | "info"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({
        kind: "info",
        text: "Password recovery is currently unavailable on this local preview.",
      });
      return;
    }
    setLoading(true);
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/account/reset-password`,
    });
    setLoading(false);
    setStatus(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : {
            kind: "ok",
            text: "If an account exists for that email address, we have sent a password reset link.",
          }
    );
  };

  return (
    <AuthShell
      eyebrow="Password Recovery"
      title="Reset your password"
      subtitle="Enter your registered email address to receive a secure password reset link."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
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
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
        >
          <Mail className="h-4 w-4" />
          {loading ? "Sending…" : "Send reset link"}
        </button>
      </form>

      {status && (
        <p
          role="status"
          className={`mt-4 rounded-xl p-3 text-xs font-semibold ${
            status.kind === "error"
              ? "bg-[#fff4f4] text-[#9c3036]"
              : status.kind === "ok"
                ? "bg-[#eaf6ef] text-[#13724c]"
                : "bg-[#fff9dd] text-[#4e3e08]"
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="mt-6 border-t border-[#efefec] pt-4 text-xs font-bold">
        <Link href="/account/login" className="underline underline-offset-2">
          Back to sign in
        </Link>
      </div>
    </AuthShell>
  );
}
