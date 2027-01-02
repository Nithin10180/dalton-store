"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { evaluatePasswordStrength, friendlyAuthError } from "@/lib/auth-ui";
import { AuthShell } from "@/components/AuthShell";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [status, setStatus] = useState<{ kind: "error" | "ok" | "info"; text: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(password), [password]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setStatus({ kind: "error", text: "Password must be at least 8 characters long." });
      return;
    }
    if (password !== confirm) {
      setStatus({ kind: "error", text: "Passwords do not match." });
      return;
    }
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus({
        kind: "info",
        text: "Password updates require an active signed-in session.",
      });
      return;
    }
    setLoading(true);
    const { error } = await client.auth.updateUser({ password });
    setLoading(false);
    setStatus(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Your password has been updated successfully." }
    );
  };

  return (
    <AuthShell
      eyebrow="Account Security"
      title="Set a new password"
      subtitle="Choose a strong password that you do not reuse on other websites."
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label htmlFor="reset-pwd" className="block text-xs font-bold">
            New password
          </label>
          <div className="relative mt-1">
            <input
              id="reset-pwd"
              type={showPwd ? "text" : "password"}
              required
              minLength={8}
              autoComplete="new-password"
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
          {password && (
            <p className="mt-1 text-[11px] font-bold" style={{ color: strength.color }}>
              Strength: {strength.label}
            </p>
          )}
        </div>
        <label className="block text-xs font-bold">
          Confirm new password
          <input
            type={showPwd ? "text" : "password"}
            required
            minLength={8}
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-50"
        >
          <KeyRound className="h-4 w-4" />
          {loading ? "Updating…" : "Update password"}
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
        <Link href="/account" className="underline underline-offset-2">
          Go to account
        </Link>
      </div>
    </AuthShell>
  );
}
