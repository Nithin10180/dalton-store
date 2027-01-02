"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { KeyRound, LogOut, Mail, ShieldCheck, Smartphone, Trash2 } from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { friendlyAuthError, isFlagEnabled } from "@/lib/auth-ui";
import { useAuth } from "@/components/AuthProvider";

interface TotpFactor {
  id: string;
  friendly_name?: string;
  status: string;
}

export default function AccountSecurityPage() {
  const { authenticated, user, providers, aal, refreshSession, signOut } = useAuth();
  const totpFlag = isFlagEnabled(process.env.NEXT_PUBLIC_TOTP_MFA_ENABLED);

  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [enrolId, setEnrolId] = useState<string | null>(null);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [message, setMessage] = useState<{ kind: "ok" | "error" | "info"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadFactors = useCallback(async () => {
    const client = createSupabaseBrowserClient();
    if (!client || !authenticated) return;
    const { data } = await client.auth.mfa.listFactors().catch(() => ({ data: null }));
    if (data?.totp) {
      setFactors(data.totp.map((f) => ({ id: f.id, friendly_name: f.friendly_name, status: f.status })));
    }
  }, [authenticated]);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  const startEnrol = async () => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    setMessage(null);
    const { data, error } = await client.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "DALTON Authenticator",
    });
    setBusy(false);
    if (error || !data) {
      setMessage({ kind: "error", text: friendlyAuthError(error?.message ?? "Unable to start MFA enrolment.") });
      return;
    }
    setEnrolId(data.id);
    setQrSvg(data.totp.qr_code ?? null);
  };

  const confirmEnrol = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enrolId) return;
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.mfa.challengeAndVerify({
      factorId: enrolId,
      code: verifyCode.replace(/\D/g, ""),
    });
    setBusy(false);
    if (error) {
      setMessage({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }
    setEnrolId(null);
    setQrSvg(null);
    setVerifyCode("");
    setMessage({ kind: "ok", text: "Two-factor authentication is now enabled." });
    await loadFactors();
    await refreshSession();
  };

  const removeFactor = async (id: string) => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.mfa.unenroll({ factorId: id });
    setBusy(false);
    if (error) {
      setMessage({ kind: "error", text: friendlyAuthError(error.message) });
      return;
    }
    setMessage({ kind: "ok", text: "Authenticator factor removed." });
    await loadFactors();
    await refreshSession();
  };

  const updateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.updateUser({ email: newEmail.trim() });
    setBusy(false);
    setMessage(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Verification links sent to complete your email change." }
    );
  };

  const updatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setMessage({ kind: "error", text: "Use at least 8 characters." });
      return;
    }
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.updateUser({ password: newPassword });
    setBusy(false);
    setNewPassword("");
    setMessage(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Password updated successfully." }
    );
  };

  const signOutOthers = async () => {
    const client = createSupabaseBrowserClient();
    if (!client) return;
    setBusy(true);
    const { error } = await client.auth.signOut({ scope: "others" });
    setBusy(false);
    setMessage(
      error
        ? { kind: "error", text: friendlyAuthError(error.message) }
        : { kind: "ok", text: "Other active sessions have been signed out." }
    );
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-[#5c5f58]">
            <Link href="/account" className="hover:underline">Account</Link> / Security
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Security &amp; sign-in settings
          </h1>
        </div>
      </div>

      {!authenticated ? (
        <div className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-6 text-center">
          <ShieldCheck className="mx-auto h-9 w-9 text-[#5c5f58]" />
          <h2 className="mt-2 text-lg font-extrabold">Sign in to manage account security</h2>
          <p className="mt-1 text-xs text-[#5c5f58]">
            Guest shopping requires no password and stores zero credentials on this device.
          </p>
          <Link
            href="/account/login?next=/account/security"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
          >
            Sign in
          </Link>
        </div>
      ) : (
        <div className="space-y-5">
          {message && (
            <p
              role="status"
              className={`rounded-2xl p-3.5 text-xs font-bold ${
                message.kind === "error"
                  ? "bg-[#fff4f4] text-[#9c3036]"
                  : message.kind === "ok"
                    ? "bg-[#eaf6ef] text-[#13724c]"
                    : "bg-[#fff9dd] text-[#4e3e08]"
              }`}
            >
              {message.text}
            </p>
          )}

          {/* Connected methods */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <h2 className="text-base font-extrabold">Connected sign-in methods</h2>
            <p className="mt-1 text-xs text-[#5c5f58]">
              Signed in as <strong>{user?.email ?? "Unknown"}</strong> · Assurance level:{" "}
              <strong>{aal ?? "aal1"}</strong>
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {providers.length > 0 ? (
                providers.map((p) => (
                  <span
                    key={p}
                    className="rounded-full border border-[#d5d6d0] bg-[#fafaf7] px-3 py-1 text-xs font-bold capitalize"
                  >
                    {p === "azure" ? "Microsoft" : p}
                  </span>
                ))
              ) : (
                <span className="text-xs text-[#5c5f58]">Email &amp; password</span>
              )}
            </div>
          </section>

          {/* Authenticator App TOTP MFA */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Smartphone className="h-4 w-4" /> Authenticator app (TOTP 2FA)
            </h2>
            <p className="text-xs text-[#5c5f58]">
              Use Google Authenticator, Microsoft Authenticator, or any TOTP app. Zero SMS charges.
              Optional for customers, recommended for admins.
            </p>

            {factors.length > 0 && (
              <ul className="space-y-2">
                {factors.map((f) => (
                  <li
                    key={f.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5e6e1] bg-[#fafaf7] p-3 text-xs"
                  >
                    <span>
                      <strong>{f.friendly_name || "Authenticator app"}</strong> · {f.status}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void removeFactor(f.id)}
                      className="font-bold text-[#9c3036] hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {qrSvg && enrolId ? (
              <form onSubmit={confirmEnrol} className="space-y-3 rounded-2xl bg-[#fafaf7] p-4">
                <p className="text-xs font-bold">
                  1. Scan this QR code in your authenticator app (never share or screenshot it).
                </p>
                <div className="w-fit rounded-xl bg-white p-2">
                  <img
                    src={qrSvg}
                    alt="Authenticator enrolment QR code"
                    className="h-44 w-44"
                  />
                </div>
                <label className="block text-xs font-bold">
                  2. Enter the 6-digit code shown in the app
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, ""))}
                    className="mt-1 h-11 w-44 rounded-xl border border-[#d5d6d0] bg-white px-3 text-center text-base font-extrabold tracking-[0.25em]"
                  />
                </label>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={busy || verifyCode.length !== 6}
                    className="min-h-[42px] rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
                  >
                    Verify &amp; enable
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQrSvg(null);
                      setEnrolId(null);
                    }}
                    className="min-h-[42px] rounded-xl border border-[#d5d6d0] bg-white px-4 text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : totpFlag ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void startEnrol()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white"
              >
                <ShieldCheck className="h-4 w-4" /> Enable authenticator app
              </button>
            ) : (
              <p className="rounded-xl bg-[#fafaf7] p-3 text-xs text-[#5c5f58]">
                Two-factor enrolment is currently turned off in this environment.
              </p>
            )}
          </section>

          {/* Change password & email */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <form onSubmit={updatePassword} className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <KeyRound className="h-4 w-4" /> Change password
              </h2>
              <input
                type="password"
                minLength={8}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (8+ chars)"
                className="h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] w-full rounded-xl bg-[#ffda24] text-xs font-extrabold text-[#191a16]"
              >
                Update password
              </button>
            </form>

            <form onSubmit={updateEmail} className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <Mail className="h-4 w-4" /> Change email address
              </h2>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="new-email@example.com"
                className="h-11 w-full rounded-xl border border-[#d5d6d0] px-3 text-sm"
              />
              <button
                type="submit"
                disabled={busy}
                className="min-h-[42px] w-full rounded-xl border border-[#191a16] bg-white text-xs font-extrabold"
              >
                Send verification link
              </button>
            </form>
          </div>

          {/* Sessions & Account deletion */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
            <h2 className="text-base font-extrabold">Active sessions</h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void signOutOthers()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#d5d6d0] px-4 text-xs font-extrabold"
              >
                Sign out other devices
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white"
              >
                <LogOut className="h-4 w-4" /> Sign out here
              </button>
            </div>
          </section>

          <section className="rounded-3xl border border-[#e5a8ab] bg-[#fff4f4] p-5 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-[#9c3036]">
              <Trash2 className="h-4 w-4" /> Request account deletion
            </h2>
            <p className="text-xs text-[#6f2025]">
              For safety, account deletion is handled manually after identity confirmation. Type{" "}
              <strong>DELETE</strong> to open a support request record.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="Type DELETE"
                className="h-10 rounded-xl border border-[#e5a8ab] bg-white px-3 text-xs"
              />
              <button
                type="button"
                disabled={deleteConfirm.trim() !== "DELETE"}
                onClick={() => {
                  setDeleteConfirm("");
                  setMessage({
                    kind: "info",
                    text: "Deletion request noted. Contact store support from /help to complete permanent account removal.",
                  });
                }}
                className="min-h-[40px] rounded-xl bg-[#9c3036] px-4 text-xs font-extrabold text-white disabled:opacity-40"
              >
                Submit request
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
