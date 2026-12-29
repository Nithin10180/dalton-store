#!/usr/bin/env node
/**
 * Owner-only CLI to grant or revoke the protected 'admin' role on a verified Auth user UUID.
 * Usage:
 *   node scripts/manage-admin.mjs grant <auth-user-uuid>
 *   node scripts/manage-admin.mjs revoke <auth-user-uuid>
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const STORE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const envLocalPath = path.join(STORE_ROOT, ".env.local");
if (fs.existsSync(envLocalPath)) {
  for (const line of fs.readFileSync(envLocalPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

const [action, userId] = process.argv.slice(2);
const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
if ((action !== "grant" && action !== "revoke") || !uuidRegex.test(userId || "")) {
  console.error("Usage: node scripts/manage-admin.mjs <grant|revoke> <verified-auth-user-uuid>");
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in env or store/.env.local.");
  process.exit(1);
}

const nextRole = action === "grant" ? "admin" : "customer";
const res = await fetch(`${url}/rest/v1/user_roles?on_conflict=user_id`, {
  method: "POST",
  headers: {
    apikey: secretKey,
    Authorization: `Bearer ${secretKey}`,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=representation",
  },
  body: JSON.stringify({
    user_id: userId,
    role: nextRole,
    granted_at: new Date().toISOString(),
  }),
});

if (!res.ok) {
  console.error(`Failed (${res.status}):`, await res.text());
  process.exit(1);
}

console.log(JSON.stringify({ status: "ok", userId, role: nextRole }));
