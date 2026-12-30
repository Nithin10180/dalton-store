"use client";

import React from "react";
import { X } from "lucide-react";
import { useStore } from "./StoreProvider";

export function ToastHost() {
  const { toast, dismissToast } = useStore();
  if (!toast) return null;
  const showQuickBag =
    /added .* to cart/i.test(toast.text) && !toast.undoLabel;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 left-1/2 z-[60] flex max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-2xl bg-[#191a16] px-4 py-3 text-sm font-semibold text-white shadow-xl lg:bottom-6"
    >
      <span className="truncate">{toast.text}</span>
      {showQuickBag && (
        <button
          type="button"
          onClick={() => {
            dismissToast();
            window.dispatchEvent(new Event("dalton:open-mini-cart"));
          }}
          className="shrink-0 rounded-lg bg-[#ffda24] px-2.5 py-1 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00]"
        >
          View bag
        </button>
      )}
      {toast.undoLabel && toast.onUndo && (
        <button
          type="button"
          onClick={() => {
            toast.onUndo?.();
            dismissToast();
          }}
          className="shrink-0 rounded-lg bg-[#ffda24] px-2.5 py-1 text-xs font-extrabold text-[#191a16] hover:bg-[#ffce00]"
        >
          {toast.undoLabel}
        </button>
      )}
      <button
        type="button"
        onClick={dismissToast}
        aria-label="Dismiss notification"
        className="shrink-0 text-white/75 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
