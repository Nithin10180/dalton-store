"use client";

import React, { useState } from "react";
import Link from "next/link";
import { SAMPLE_DELIVERY_ZONES } from "@/lib/serviceability";
import { useStore } from "@/components/StoreProvider";

export default function HelpPage() {
  const { state, createSupportCase } = useStore();
  const [orderRef, setOrderRef] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    createSupportCase(orderRef || null, subject.trim(), message.trim());
    setSubject("");
    setMessage("");
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Help, policies &amp; support cases
        </h1>
        <p className="mt-1 text-sm text-[#5c5f58]">
          DALTON is a personal non-commercial portfolio demo. No external email, SMS, or phone
          support lines are operated.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section id="delivery" className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
          <h2 className="text-base font-extrabold">Example delivery zones</h2>
          <p className="mt-1 text-xs text-[#5c5f58]">
            Standard delivery is ₹49 for nonempty orders under ₹499 before coupons, and free from
            ₹499.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {SAMPLE_DELIVERY_ZONES.map((z) => (
              <div key={z.pinCode} className="rounded-xl bg-[#fafaf7] p-2.5">
                <p className="font-extrabold">
                  {z.city} · {z.pinCode}
                </p>
                <p className="text-[#5c5f58]">
                  {z.etaDaysMin}–{z.etaDaysMax} days (simulated)
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3 text-xs leading-relaxed text-[#3f413c]">
          <div id="returns" className="scroll-mt-32">
            <h2 className="text-base font-extrabold text-[#191a16]">Returns &amp; Refunds</h2>
            <p className="mt-1">
              7-day simulated return window on delivered demo orders. Personal hygiene categories
              note unopened-item demo rules requiring review for real retail use. Refunds are only
              simulated for demo orders or recorded via provider verification in connected Test Mode.
            </p>
          </div>
          <div id="privacy" className="scroll-mt-32 border-t border-[#efefec] pt-2.5">
            <h2 className="text-sm font-extrabold text-[#191a16]">Privacy Policy (Demo)</h2>
            <p className="mt-1">
              No location permissions are requested, no sensitive search terms appear on home
              suggestions, delivery phone numbers remain unverified and masked in summaries, and
              no third-party analytics receive orders or searches.
            </p>
          </div>
          <div id="terms" className="scroll-mt-32 border-t border-[#efefec] pt-2.5">
            <h2 className="text-sm font-extrabold text-[#191a16]">Terms of Demo Use</h2>
            <p className="mt-1">
              Personal non-commercial portfolio showcase. Prices, stock counts, brands pictured,
              and receipts are illustrative only — no sale, endorsement, warranty, tax invoice, or
              delivery obligation is created. Live payments are strictly rejected.
            </p>
          </div>
          <div id="contact" className="scroll-mt-32 border-t border-[#efefec] pt-2.5">
            <h2 className="text-sm font-extrabold text-[#191a16]">Contact</h2>
            <p className="mt-1">
              No commercial hotline, email desk, or WhatsApp/SMS support channel is operated for
              this portfolio demo. Use the in-app support case form below to test case tracking.
            </p>
          </div>
          <Link href="/credits" className="inline-block font-extrabold underline">
            View full photo credits &amp; licences
          </Link>
        </section>
      </div>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_1fr]">
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5"
        >
          <h2 className="text-base font-extrabold">Create a demo support case</h2>
          <select
            value={orderRef}
            onChange={(e) => setOrderRef(e.target.value)}
            aria-label="Link to demo order"
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          >
            <option value="">General question (no order linked)</option>
            {state.orders.map((o) => (
              <option key={o.id} value={o.orderRef}>
                {o.orderRef}
              </option>
            ))}
          </select>
          <input
            required
            placeholder="Subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className="h-11 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm"
          />
          <textarea
            required
            rows={3}
            placeholder="Describe your demo question"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-[#d5d6d0] bg-white p-3 text-sm"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
          >
            Submit support case
          </button>
        </form>

        <div className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
          <h2 className="text-base font-extrabold">Your cases ({state.cases.length})</h2>
          {state.cases.length === 0 ? (
            <p className="mt-3 text-xs text-[#5c5f58]">No support cases created yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5 text-xs">
              {state.cases.map((c) => (
                <div key={c.id} className="rounded-xl border border-[#efefec] p-3">
                  <div className="flex justify-between font-extrabold">
                    <span>{c.subject}</span>
                    <span className="capitalize text-[#13724c]">{c.status}</span>
                  </div>
                  {c.orderRef && <p className="text-[#5c5f58]">Order: {c.orderRef}</p>}
                  <p className="mt-1 text-[#3f413c]">{c.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
