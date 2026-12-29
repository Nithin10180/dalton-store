"use client";

import React, { useState } from "react";
import Link from "next/link";
import { MapPin, Trash2 } from "lucide-react";
import { INDIAN_PIN_REGEX, lookupDeliveryZone } from "@/lib/serviceability";
import { maskIndianMobile, normalizeIndianMobile } from "@/lib/phone";
import { useStore } from "@/components/StoreProvider";

export default function AddressesPage() {
  const { state, saveAddress, deleteAddress, setDefaultAddress } = useStore();
  const [form, setForm] = useState({
    label: "Home" as "Home" | "Work" | "Other",
    recipient: "",
    phone: "",
    line1: "",
    locality: "",
    landmark: "",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "",
  });
  const [error, setError] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normPhone = normalizeIndianMobile(form.phone);
    if (!normPhone) {
      setError("Enter a valid 10-digit Indian mobile number or +91 form starting with 6–9.");
      return;
    }
    if (!INDIAN_PIN_REGEX.test(form.pinCode.trim())) {
      setError("Enter a valid 6-digit Indian PIN code starting with 1–9.");
      return;
    }
    const z = lookupDeliveryZone(form.pinCode.trim());
    saveAddress({
      ...form,
      phone: normPhone,
      pinCode: form.pinCode.trim(),
      city: z.zone?.city ?? form.city,
      state: z.zone?.state ?? form.state,
      isDefault: state.addresses.length === 0,
    });
    setForm({
      label: "Home",
      recipient: "",
      phone: "",
      line1: "",
      locality: "",
      landmark: "",
      city: "Bengaluru",
      state: "Karnataka",
      pinCode: "",
    });
    setError("");
  };

  return (
    <div className="space-y-6">
      <div className="text-xs font-semibold text-[#5c5f58]">
        <Link href="/account" className="hover:underline">
          Account
        </Link>{" "}
        / <span className="text-[#191a16]">Addresses</span>
      </div>
      <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
        Sample address book
      </h1>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          {state.addresses.map((a) => {
            const z = lookupDeliveryZone(a.pinCode);
            return (
              <div
                key={a.id}
                className="rounded-2xl border border-[#e5e6e1] bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-2 text-sm font-extrabold">
                      <MapPin className="h-4 w-4" />
                      {a.recipient}
                      <span className="rounded bg-[#f6f6f3] px-2 py-0.5 text-[10.5px]">
                        {a.label}
                      </span>
                      {a.isDefault && (
                        <span className="rounded bg-[#fff9dd] px-2 py-0.5 text-[10.5px] text-[#5a460b]">
                          Default
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-xs text-[#5c5f58]">
                      {a.line1}, {a.locality}, {a.city}, {a.state} — {a.pinCode}
                    </p>
                    <p className="text-xs text-[#5c5f58]">
                      Delivery contact (unverified): {maskIndianMobile(a.phone)}
                    </p>
                    <p
                      className={`mt-1 text-[11px] font-bold ${
                        z.serviceable ? "text-[#13724c]" : "text-[#9c3036]"
                      }`}
                    >
                      {z.message}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    {!a.isDefault && (
                      <button
                        type="button"
                        onClick={() => setDefaultAddress(a.id)}
                        className="rounded-lg border border-[#e5e6e1] px-2.5 py-1.5"
                      >
                        Make default
                      </button>
                    )}
                    {state.addresses.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteAddress(a.id)}
                        aria-label={`Delete address for ${a.recipient}`}
                        className="p-2 text-[#9c3036]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <form
          onSubmit={handleSubmit}
          className="h-fit space-y-3 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5"
        >
          <h2 className="text-base font-extrabold">Add fictional demo address</h2>
          <div className="flex gap-2">
            {(["Home", "Work", "Other"] as const).map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setForm((f) => ({ ...f, label: lbl }))}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  form.label === lbl
                    ? "bg-[#191a16] text-white"
                    : "border border-[#d5d6d0] bg-white"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <input
            required
            placeholder="Recipient name"
            value={form.recipient}
            onChange={(e) => setForm((f) => ({ ...f, recipient: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <input
            required
            type="tel"
            maxLength={16}
            placeholder="10-digit mobile or +91 form (unverified)"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <input
            required
            placeholder="Address line 1"
            value={form.line1}
            onChange={(e) => setForm((f) => ({ ...f, line1: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <input
            required
            placeholder="Locality"
            value={form.locality}
            onChange={(e) => setForm((f) => ({ ...f, locality: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <input
            placeholder="Landmark (optional)"
            value={form.landmark}
            onChange={(e) => setForm((f) => ({ ...f, landmark: e.target.value }))}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              required
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className="h-11 rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
            />
            <input
              required
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN"
              value={form.pinCode}
              onChange={(e) => setForm((f) => ({ ...f, pinCode: e.target.value.replace(/\D/g, "") }))}
              className="h-11 rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
            />
          </div>
          {error && <p className="text-xs font-bold text-[#9c3036]">{error}</p>}
          <button
            type="submit"
            className="min-h-[46px] w-full rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16]"
          >
            Save address
          </button>
        </form>
      </div>
    </div>
  );
}
