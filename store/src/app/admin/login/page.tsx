"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Shield } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

  const handleGoogle = async () => {
    const client = createSupabaseBrowserClient();
    if (!client) {
      setStatus("Supabase Auth is not configured.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/admin`,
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
      setStatus("Supabase Auth is not configured in this local demo environment.");
      return;
    }
    setLoading(true);
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error) {
      setLoading(false);
      setStatus(error.message);
      return;
    }
    router.push("/admin");
    router.refresh();
  };

  return (
    <div className="mx-auto my-8 max-w-md rounded-3xl border border-[#e5e6e1] bg-white p-6 shadow-sm sm:p-8">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <Shield className="h-4 w-4" />
        <span>Restricted Admin Sign In</span>
      </div>
      <h1 className="mt-2 text-2xl font-extrabold tracking-tight">DALTON Admin</h1>
      <p className="mt-1 text-xs leading-relaxed text-[#5c5f58]">
        Only individually provisioned Auth user UUIDs granted the{" "}
        <code className="font-mono">admin</code> role in{" "}
        <code className="font-mono">public.user_roles</code> may access connected admin tools.
        Public admin registration is disabled. No shared password or email allowlist is used.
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
          Provisioned admin email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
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
            className="mt-1 h-11 w-full rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-normal"
          />
        </label>
        <button
          type="submit"
          disabled={loading}
          className="min-h-[46px] w-full rounded-xl bg-[#191a16] text-sm font-extrabold text-white hover:bg-[#33342c] disabled:opacity-50"
        >
          {loading ? "Verifying role…" : "Sign in to admin"}
        </button>
      </form>

      {status && (
        <p role="alert" className="mt-4 rounded-xl bg-[#fff4f4] p-3 text-xs font-bold text-[#9c3036]">
          {status}
        </p>
      )}

      <div className="mt-5 flex justify-between text-xs font-semibold text-[#5c5f58]">
        <Link href="/" className="hover:underline">
          Return to storefront
        </Link>
        <Link href="/account/login" className="hover:underline">
          Customer sign in
        </Link>
      </div>
    </div>
  );
}
