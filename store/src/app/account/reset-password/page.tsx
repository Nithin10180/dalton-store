"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setStatus("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setStatus("Passwords do not match.");
      return;
    }
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Supabase Auth is not configured in offline demo mode.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.updateUser({ password });
    setLoading(false);
    setStatus(error ? error.message : "Password updated. You can now continue shopping.");
  };

  return (
    <div className="mx-auto my-6 max-w-md rounded-3xl border border-[#e5e6e1] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <KeyRound className="h-4 w-4" />
        <span>Set a new password</span>
      </div>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">Choose new password</h1>
      <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
        <label className="block text-xs font-bold">
          New password
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
        <label className="block text-xs font-bold">
          Confirm password
          <input
            type="password"
            required
            minLength={8}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
        >
          {loading ? "Updating…" : "Update password"}
        </button>
      </form>

      {status && (
        <p role="status" className="mt-4 rounded-xl bg-[#fff9dd] p-3 text-xs font-semibold text-[#4e3e08]">
          {status}
        </p>
      )}
      <div className="mt-5 text-xs font-bold">
        <Link href="/account" className="underline underline-offset-2">
          Go to account
        </Link>
      </div>
    </div>
  );
}
