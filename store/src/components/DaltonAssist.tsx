"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare, Send, Sparkles, X } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { answerDaltonAssist, type AssistReply } from "@/lib/dalton-assist";
import { useStore } from "./StoreProvider";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  text: string;
  reply?: AssistReply;
}

const STARTER_PROMPTS = [
  "Headphones under ₹2,000",
  "Which coupon saves the most?",
  "What is my order status?",
  "Explain the return policy",
];

/**
 * Floating DALTON Assist panel powered by local catalogue-grounded retrieval
 * (zero paid AI APIs, zero fabricated products/orders, never auto-places orders).
 */
export function DaltonAssist() {
  const pathname = usePathname();
  const { catalogMap, state, disabledCouponSet } = useStore();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Hi! I am DALTON Assist. Ask me to find products under a budget, check your best coupon, track a demo order, or explain delivery & returns.",
    },
  ]);
  const endRef = useRef<HTMLDivElement>(null);

  const products = useMemo(() => [...catalogMap.values()], [catalogMap]);

  // Keep checkout, admin, and dense Smart Budget summary unobstructed
  const hidden =
    pathname.startsWith("/checkout") || pathname.startsWith("/admin");
  if (hidden) return null;

  const send = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = answerDaltonAssist({
      message: clean,
      products,
      cartLines: state.cart,
      orders: state.orders,
      disabledCoupons: disabledCouponSet,
    });
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: clean },
      { id: `a-${Date.now() + 1}`, role: "assistant", text: reply.text, reply },
    ]);
    setInput("");
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 40);
  };

  // Position cleanly above MobileBottomNav (and CompareTray when items are compared)
  const launcherBottom =
    state.compareIds.length > 0 && !pathname.startsWith("/compare")
      ? "bottom-[132px] lg:bottom-24"
      : "bottom-[76px] lg:bottom-5";

  return (
    <div className="no-print">
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open DALTON Assist shopping helper"
          data-testid="dalton-assist-trigger"
          className={`fixed right-3 z-40 inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-[#191a16]/20 bg-[#191a16] px-3.5 text-xs font-extrabold text-[#ffda24] shadow-xl transition-transform hover:scale-[1.03] sm:right-5 ${launcherBottom}`}
        >
          <MessageSquare className="h-4 w-4 shrink-0" />
          <span className="hidden sm:inline">DALTON Assist</span>
        </button>
      )}

      {open && (
        <section
          role="dialog"
          aria-label="DALTON Assist shopping assistant"
          className="fixed bottom-3 right-3 z-50 flex h-[min(560px,calc(100dvh-96px))] w-[min(390px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-[#e5e6e1] bg-white shadow-2xl sm:bottom-5 sm:right-5"
        >
          <header className="flex items-center justify-between gap-2 bg-[#191a16] px-4 py-3 text-white">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-[#ffda24]">
                <Sparkles className="h-4 w-4" /> DALTON Assist
              </p>
              <p className="truncate text-[10.5px] text-white/75">
                Catalogue-grounded retrieval · Zero paid AI APIs
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close DALTON Assist"
              className="grid h-8 w-8 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`space-y-2 ${m.role === "user" ? "flex justify-end" : ""}`}
              >
                <div
                  className={`max-w-[92%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                    m.role === "user"
                      ? "bg-[#ffda24] font-bold text-[#191a16]"
                      : "border border-[#efefec] bg-[#fafaf7] text-[#191a16]"
                  }`}
                >
                  <p>{m.text}</p>
                  {m.reply?.products && m.reply.products.length > 0 && (
                    <div className="mt-2.5 space-y-2">
                      {m.reply.products.map((p) => (
                        <Link
                          key={p.id}
                          href={`/product/${p.slug}`}
                          onClick={() => setOpen(false)}
                          className="flex items-center gap-2 rounded-xl border border-[#e5e6e1] bg-white p-1.5 hover:border-[#191a16]"
                        >
                          <img
                            src={p.image}
                            alt={p.imageAlt}
                            className="h-11 w-11 shrink-0 rounded-lg bg-[#f6f6f3] object-contain p-0.5"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[11.5px] font-extrabold">{p.title}</p>
                            <p className="text-[10.5px] font-bold text-[#13724c]">
                              {formatINR(p.pricePaise)} · {p.category}
                            </p>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}
                  {m.reply?.links && m.reply.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.reply.links.map((l) => (
                        <Link
                          key={l.href}
                          href={l.href}
                          onClick={() => setOpen(false)}
                          className="rounded-lg border border-[#d5d6d0] bg-white px-2.5 py-1 text-[10.5px] font-extrabold hover:bg-[#fff9dd]"
                        >
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-[#efefec] px-3 py-2 no-scrollbar">
            {STARTER_PROMPTS.map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => send(sp)}
                className="shrink-0 rounded-full border border-[#e5e6e1] bg-[#fafaf7] px-2.5 py-1 text-[10.5px] font-bold hover:bg-[#fff9dd]"
              >
                {sp}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 border-t border-[#e5e6e1] p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about products, coupons, orders…"
              aria-label="Message DALTON Assist"
              className="h-10 min-w-0 flex-1 rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#ffda24] text-[#191a16] hover:bg-[#ffce00]"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
