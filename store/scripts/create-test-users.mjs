#!/usr/bin/env node
/**
 * Owner-only local development helper to create two Supabase Auth test users
 * with freshly generated random passwords (never hardcoded or committed).
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in environment.
 */
import crypto from "node:crypto";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secretKey = process.env.SUPABASE_SECRET_KEY;
if (!url || !secretKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY. This helper only runs against your own configured Supabase project."
  );
  process.exit(1);
}

const customerEmail =
  process.env.DALTON_TEST_CUSTOMER_EMAIL || "customer-test@example.invalid";
const adminEmail =
  process.env.DALTON_TEST_ADMIN_EMAIL || "admin-test@example.invalid";

function randomPassword() {
  return `Dlt!${crypto.randomBytes(12).toString("base64url")}9`;
}

async function createUser(email, role) {
  const password = randomPassword();
  const res = await fetch(`${url.replace(/\/$/, "")}/auth/v1/admin/users`, {
    method: "POST",
    headers: {
      apikey: secretKey,
      Authorization: `Bearer ${secretKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(`Failed creating ${role} (${res.status}): ${JSON.stringify(body)}`);
  }
  if (role === "admin" && body.id) {
    await fetch(`${url.replace(/\/$/, "")}/rest/v1/user_roles`, {
      method: "POST",
      headers: {
        apikey: secretKey,
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates",
      },
      body: JSON.stringify({ user_id: body.id, role: "admin" }),
    });
  }
  console.log({ role, email, userId: body.id, passwordGeneratedOnce: password });
}

Promise.all([
  createUser(customerEmail, "customer"),
  createUser(adminEmail, "admin"),
]).catch((err) => {
  console.error(err.message);
  process.exit(1);
});
