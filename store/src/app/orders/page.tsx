"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, RefreshCw, Search } from "lucide-react";
import { formatINR, formatISTDate } from "@/lib/currency";
import { useStore } from "@/components/StoreProvider";

type OrderTab = "all" | "active" | "past" | "cancelled" | "returned";

export default function OrdersPage() {
  const router = useRouter();
  const { hydrated, state, reorderFromOrder } = useStore();
  const [tab, setTab] = useState<OrderTab>("all");
  const [q, setQ] = useState("");

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return state.orders.filter((o) => {
      const hasReturn = state.returns.some((r) => r.orderId === o.id);
      if (tab === "active" && ["delivered", "cancelled"].includes(o.fulfilmentState)) return false;
      if (tab === "past" && o.fulfilmentState !== "delivered") return false;
      if (tab === "cancelled" && o.fulfilmentState !== "cancelled") return false;
      if (tab === "returned" && !hasReturn) return false;
      if (!query) return true;
      return (
        o.orderRef.toLowerCase().includes(query) ||
        o.lines.some((l) => l.title.toLowerCase().includes(query))
      );
    });
  }, [state.orders, state.returns, tab, q]);

  if (!hydrated) {
    return <div className="h-48 animate-pulse rounded-3xl bg-[#f6f6f3]" />;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">My orders</h1>
        <p className="text-xs text-[#5c5f58] sm:text-sm">
          Demo orders saved in this browser only. Fulfilment and payment states are tracked
          separately.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
          {(["all", "active", "past", "cancelled", "returned"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-[40px] shrink-0 rounded-xl border px-3.5 text-xs font-extrabold capitalize ${
                tab === t
                  ? "border-[#191a16] bg-[#191a16] text-white"
                  : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="flex h-10 w-full max-w-xs items-center gap-2 rounded-xl border border-[#e5e6e1] bg-white px-3">
          <Search className="h-4 w-4 text-[#5c5f58]" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search reference or product"
            aria-label="Search orders"
            className="min-w-0 flex-1 bg-transparent text-xs font-medium focus:outline-none"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
          <Package className="mx-auto h-10 w-10 text-[#5c5f58]" />
          <h2 className="mt-3 text-lg font-extrabold">No matching orders</h2>
          <p className="mt-1 text-sm text-[#5c5f58]">
            Complete a simulated checkout to track receipts, cancellations, and reorders.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
          >
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-[#e5e6e1] bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-base font-extrabold">{order.orderRef}</span>
                  <span className="ml-2 rounded bg-[#fff9dd] px-2 py-0.5 text-[10.5px] font-bold text-[#5a460b]">
                    DEMO
                  </span>
                  <p className="text-xs text-[#5c5f58]">
                    {formatISTDate(order.createdAt)} · {order.addressSnapshot.city} ·{" "}
                    {order.paymentMethod.replace("_", " ").toUpperCase()}
                  </p>
                </div>
                <span className="text-lg font-extrabold">{formatINR(order.totalPaise)}</span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {order.lines.map((l) => (
                  <div
                    key={l.sku}
                    className="flex items-center gap-2 rounded-xl border border-[#efefec] bg-[#fafaf7] p-1.5 pr-3"
                  >
                    <img
                      src={l.image}
                      alt={l.imageAlt}
                      className="h-10 w-10 rounded-lg bg-white object-contain p-0.5"
                    />
                    <span className="max-w-[180px] truncate text-xs font-bold">
                      {state.preferences.discreetDisplay && l.isSensitive
                        ? `Private item (${l.productId})`
                        : l.title}{" "}
                      ×{l.quantity}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#efefec] pt-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-[#f6f6f3] px-2 py-1 font-extrabold capitalize">
                    Fulfilment: {order.fulfilmentState.replaceAll("_", " ")}
                  </span>
                  <span
                    className={`rounded-md px-2 py-1 font-extrabold ${
                      order.paymentState === "captured"
                        ? "bg-[#eaf6ef] text-[#13724c]"
                        : order.paymentState === "cod_due"
                          ? "bg-[#fff9dd] text-[#5a460b]"
                          : order.paymentState === "refunded"
                            ? "bg-[#f0f4ff] text-[#2554b0]"
                            : "bg-[#f6f6f3] text-[#191a16]"
                    }`}
                  >
                    Payment:{" "}
                    {order.paymentState === "cod_due"
                      ? "Payment due (COD)"
                      : order.paymentState === "captured"
                        ? "Simulated paid"
                        : order.paymentState.replaceAll("_", " ")}
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <Link
                    href={`/orders/${order.id}`}
                    className="font-extrabold underline underline-offset-2"
                  >
                    View details &amp; receipt
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      reorderFromOrder(order.id);
                      router.push("/cart");
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#ffda24] px-3 font-extrabold text-[#191a16]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Buy again
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
