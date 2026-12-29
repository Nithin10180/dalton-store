"use client";

import React, { useEffect, useRef, useState } from "react";
import { MapPin, X } from "lucide-react";
import { SAMPLE_DELIVERY_ZONES, lookupDeliveryZone } from "@/lib/serviceability";
import { useStore } from "./StoreProvider";

export function PinModal() {
  const { pinModalOpen, closePinModal, state, setDeliveryPin } = useStore();
  const [input, setInput] = useState(state.deliveryPin);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pinModalOpen) {
      setInput(state.deliveryPin);
      setFeedback(null);
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [pinModalOpen, state.deliveryPin]);

  useEffect(() => {
    if (!pinModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closePinModal();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pinModalOpen, closePinModal]);

  if (!pinModalOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = setDeliveryPin(input);
    const zone = lookupDeliveryZone(input);
    setFeedback({
      ok: res.ok && zone.serviceable,
      text: res.message,
    });
    if (res.ok && zone.serviceable) {
      setTimeout(closePinModal, 500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pin-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closePinModal();
      }}
    >
      <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-[#191a16]" />
            <h2 id="pin-dialog-title" className="text-lg font-extrabold tracking-tight">
              Choose delivery PIN
            </h2>
          </div>
          <button
            type="button"
            onClick={closePinModal}
            aria-label="Close delivery selector"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f6f6f3] hover:bg-[#e9eae5]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[#5c5f58]">
          No location permission is ever requested. Enter an Indian PIN code manually
          to check illustrative demo delivery zones.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={input}
            onChange={(e) => setInput(e.target.value.replace(/\D/g, ""))}
            placeholder="e.g. 560068"
            aria-label="6-digit Indian PIN code"
            className="h-11 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] px-3.5 text-sm font-semibold focus:border-[#191a16] focus:outline-none"
          />
          <button
            type="submit"
            className="h-11 shrink-0 rounded-xl bg-[#ffda24] px-5 text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00]"
          >
            Check
          </button>
        </form>

        {feedback && (
          <p
            role="status"
            className={`mt-3 rounded-xl px-3 py-2 text-xs font-semibold ${
              feedback.ok
                ? "bg-[#eaf6ef] text-[#13724c]"
                : "bg-[#fff4f4] text-[#9c3036]"
            }`}
          >
            {feedback.text}
          </p>
        )}

        <div className="mt-4">
          <p className="text-xs font-bold uppercase tracking-wider text-[#5c5f58]">
            Example demo zones
          </p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {SAMPLE_DELIVERY_ZONES.slice(0, 6).map((zone) => (
              <button
                key={zone.pinCode}
                type="button"
                onClick={() => {
                  setInput(zone.pinCode);
                  const res = setDeliveryPin(zone.pinCode);
                  setFeedback({ ok: res.ok, text: res.message });
                  setTimeout(closePinModal, 350);
                }}
                className={`flex min-h-[44px] flex-col items-start rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                  state.deliveryPin === zone.pinCode
                    ? "border-[#191a16] bg-[#fff9dd]"
                    : "border-[#e5e6e1] hover:bg-[#f6f6f3]"
                }`}
              >
                <span className="font-extrabold text-[#191a16]">
                  {zone.city} · {zone.pinCode}
                </span>
                <span className="text-[11px] text-[#5c5f58]">
                  {zone.etaDaysMin}–{zone.etaDaysMax} days
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
