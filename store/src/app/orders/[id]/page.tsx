"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  Printer,
  RefreshCw,
  RotateCcw,
  Truck,
  XCircle,
} from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/currency";
import { maskIndianMobile } from "@/lib/phone";
import { OrderBarcodeSvg, OrderTransitMap } from "@/components/OrderBarcodeSvg";
import { useStore } from "@/components/StoreProvider";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const sp = useSearchParams();
  const justPlaced = sp.get("placed") === "1";

  const {
    hydrated,
    state,
    cancelDemoOrder,
    settlePendingDemoOrder,
    requestDemoReturn,
    reorderFromOrder,
  } = useStore();

  const [confirmCancel, setConfirmCancel] = useState(false);
  const [returnSku, setReturnSku] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState("Size or fit issue");

  if (!hydrated) {
    return <div className="h-64 animate-pulse rounded-3xl bg-[#f6f6f3]" />;
  }

  const order = state.orders.find((o) => o.id === id);
  if (!order) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
        <h1 className="text-2xl font-extrabold">Order not found</h1>
        <Link
          href="/orders"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold"
        >
          View all orders
        </Link>
      </div>
    );
  }

  const canCancel = !["shipped", "out_for_delivery", "delivered", "cancelled"].includes(
    order.fulfilmentState
  );
  const isDelivered = order.fulfilmentState === "delivered";
  const orderReturns = state.returns.filter((r) => r.orderId === order.id);

  const downloadReceipt = () => {
    const html = `<!doctype html>
<html lang="en-IN"><head><meta charset="utf-8"><title>DALTON Demo Receipt ${escapeHtml(order.orderRef)}</title>
<style>body{font-family:Arial,sans-serif;max-width:680px;margin:24px auto;padding:0 16px;color:#191a16}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border-bottom:1px solid #e5e6e1;padding:8px;text-align:left;font-size:13px}.note{background:#fff9dd;padding:12px;border-radius:8px;font-size:12px}</style></head>
<body>
<h1>DALTON — Demo Receipt</h1>
<div class="note"><strong>Simulated Demo Order — Not a Tax Invoice.</strong> No real funds were collected and no goods are shipped.</div>
<p><strong>Reference:</strong> ${escapeHtml(order.orderRef)}<br>
<strong>Placed:</strong> ${escapeHtml(formatISTDateTime(order.createdAt))} IST<br>
<strong>Payment state:</strong> ${escapeHtml(order.paymentState)}<br>
<strong>Fulfilment state:</strong> ${escapeHtml(order.fulfilmentState)}<br>
<strong>Deliver to:</strong> ${escapeHtml(order.addressSnapshot.recipient)} (${escapeHtml(maskIndianMobile(order.addressSnapshot.phone))}), ${escapeHtml(order.addressSnapshot.city)} — ${escapeHtml(order.addressSnapshot.pinCode)}</p>
<table><thead><tr><th>Item</th><th>Variant</th><th>Qty</th><th>Unit</th><th>Total</th></tr></thead><tbody>
${order.lines.map((l) => `<tr><td>${escapeHtml(l.title)} (${escapeHtml(l.productId)})</td><td>${escapeHtml(l.variantLabel)}</td><td>${l.quantity}</td><td>${escapeHtml(formatINR(l.unitPricePaise))}</td><td>${escapeHtml(formatINR(l.lineTotalPaise))}</td></tr>`).join("")}
</tbody></table>
<p>MRP: ${escapeHtml(formatINR(order.mrpPaise))}<br>
Selling subtotal: ${escapeHtml(formatINR(order.subtotalPaise))}<br>
${order.discountPaise ? `Coupon (${escapeHtml(order.couponCode)}): −${escapeHtml(formatINR(order.discountPaise))}<br>` : ""}
Delivery: ${order.shippingPaise ? escapeHtml(formatINR(order.shippingPaise)) : "Free"}<br>
<strong>Total: ${escapeHtml(formatINR(order.totalPaise))}</strong></p>
</body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dalton-demo-receipt-${order.orderRef}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="no-print text-xs font-semibold text-[#5c5f58]">
        <Link href="/orders" className="hover:underline">
          My orders
        </Link>{" "}
        / <span className="text-[#191a16]">{order.orderRef}</span>
      </div>

      {justPlaced && (
        <div
          className={`relative overflow-hidden rounded-3xl border p-5 sm:p-6 ${
            order.paymentState === "failed"
              ? "border-[#e5a8ab] bg-[#fff4f4] text-[#9c3036]"
              : order.paymentState === "pending"
                ? "border-[#e5cf5f] bg-[#fff9dd] text-[#5a460b]"
                : order.paymentState === "cod_due"
                  ? "border-[#e5cf5f] bg-[#fffdf0] text-[#4e3e08]"
                  : "border-[#13724c]/30 bg-[#eaf6ef] text-[#13724c]"
          }`}
        >
          <div className="flex items-start gap-3.5">
            <span className="dalton-pop-check grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white shadow-sm">
              {order.paymentState === "failed" ? (
                <XCircle className="h-6 w-6 text-[#9c3036]" />
              ) : order.paymentState === "pending" ? (
                <Clock className="h-6 w-6 text-[#b38c00]" />
              ) : order.paymentState === "cod_due" ? (
                <Truck className="h-6 w-6 text-[#4e3e08]" />
              ) : (
                <CheckCircle2 className="h-6 w-6 text-[#13724c]" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">
                {order.mode === "demo" ? "Simulated demo transaction" : "Razorpay Test Mode"}
              </p>
              <h2 className="mt-0.5 text-lg font-extrabold sm:text-xl">
                {order.paymentState === "cod_due"
                  ? "Order placed — Cash on Delivery payment due"
                  : order.paymentState === "pending"
                    ? "Payment pending confirmation"
                    : order.paymentState === "failed"
                      ? "Payment failed — no charge captured"
                      : "Order confirmed! Thank you for shopping"}
              </h2>
              <p className="mt-1 text-xs font-semibold">
                Ref <strong>{order.orderRef}</strong> · {formatINR(order.totalPaise)} · {order.etaText}
              </p>
            </div>
          </div>
          {order.paymentState === "captured" && (
            <div aria-hidden="true" className="pointer-events-none absolute right-4 top-3 flex gap-1.5 opacity-80">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ffda24]" />
              <span className="h-2 w-2 rounded-full bg-[#191a16]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#13724c]" />
            </div>
          )}
        </div>
      )}

      {/* Horizontal fulfilment progress stepper */}
      <div className="overflow-x-auto rounded-2xl border border-[#e5e6e1] bg-white p-4">
        {order.fulfilmentState === "cancelled" ? (
          <p className="flex items-center gap-2 text-xs font-extrabold text-[#9c3036]">
            <XCircle className="h-4 w-4" /> This order has been cancelled.
          </p>
        ) : (
          <ol className="flex min-w-[460px] items-center justify-between gap-2 text-[11px] font-bold">
            {(
              [
                ["pending", "Placed"],
                ["confirmed", "Confirmed"],
                ["packed", "Packed"],
                ["shipped", "Shipped"],
                ["out_for_delivery", "Out for delivery"],
                ["delivered", "Delivered"],
              ] as const
            ).map(([stage, label], idx, arr) => {
              const curIdx = arr.findIndex((s) => s[0] === order.fulfilmentState);
              const done = curIdx >= idx;
              return (
                <li key={stage} className="flex flex-1 flex-col items-center gap-1.5 text-center">
                  <span
                    className={`grid h-6 w-6 place-items-center rounded-full text-[10px] font-extrabold ${
                      done ? "bg-[#ffda24] text-[#191a16]" : "bg-[#f0f0ec] text-[#666962]"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className={done ? "text-[#191a16]" : "text-[#787b74]"}>{label}</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      {/* Simulated hub-to-doorstep transit map */}
      <OrderTransitMap
        fulfilmentState={order.fulfilmentState}
        destinationCity={order.addressSnapshot.city}
        destinationPin={order.addressSnapshot.pinCode}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
              Non-Tax Demo Invoice • Simulated Order
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {order.orderRef}
            </h1>
            <p className="text-xs text-[#5c5f58]">
              Placed {formatISTDateTime(order.createdAt)} IST • {order.simulatedLabel}
            </p>
          </div>
          <OrderBarcodeSvg value={order.orderRef} />
        </div>

        <div className="no-print flex flex-wrap gap-2">
          <button
            type="button"
            onClick={downloadReceipt}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-4 text-xs font-extrabold hover:bg-[#f6f6f3]"
          >
            <Download className="h-4 w-4" />
            Download receipt
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-4 text-xs font-extrabold hover:bg-[#f6f6f3]"
          >
            <Printer className="h-4 w-4" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => {
              reorderFromOrder(order.id);
              router.push("/cart");
            }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16]"
          >
            <RefreshCw className="h-4 w-4" />
            Buy again
          </button>
        </div>
      </div>

      {/* Pending Payment controls */}
      {order.paymentState === "pending" && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e5cf5f] bg-[#fff9dd] p-4">
          <div className="text-xs font-semibold text-[#4e3e08]">
            <strong>Payment pending confirmation.</strong> Refresh or simulate final provider
            settlement below:
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => settlePendingDemoOrder(order.id, "captured")}
              className="rounded-xl bg-[#13724c] px-3.5 py-2 text-xs font-extrabold text-white"
            >
              Simulate capture
            </button>
            <button
              type="button"
              onClick={() => settlePendingDemoOrder(order.id, "failed")}
              className="rounded-xl border border-[#9c3036] bg-white px-3.5 py-2 text-xs font-extrabold text-[#9c3036]"
            >
              Simulate failure
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {/* Items snapshot */}
          <div className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <h2 className="text-base font-extrabold">Items in this order (snapshot)</h2>
            <div className="mt-3 divide-y divide-[#efefec]">
              {order.lines.map((line) => (
                <div key={line.sku} className="flex flex-wrap items-center gap-3 py-3">
                  <img
                    src={line.image}
                    alt={line.imageAlt}
                    className="h-16 w-16 shrink-0 rounded-xl bg-[#fafaf7] object-contain p-1"
                  />
                  <div className="min-w-0 flex-1">
                    <Link
                      href={`/product/${line.productId}`}
                      className="text-sm font-extrabold hover:underline"
                    >
                      {line.title}
                    </Link>
                    <p className="text-xs text-[#5c5f58]">
                      {line.variantLabel} · {line.sku} · Qty {line.quantity} ·{" "}
                      {formatINR(line.unitPricePaise)} each
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-sm font-extrabold">
                    {formatINR(line.lineTotalPaise)}
                  </span>
                  {isDelivered && (
                    <button
                      type="button"
                      onClick={() => setReturnSku(line.sku)}
                      className="no-print inline-flex items-center gap-1 rounded-lg border border-[#e5e6e1] px-2.5 py-1 text-xs font-bold"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Return
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {returnSku && (
            <div className="no-print rounded-2xl border border-[#e5e6e1] bg-[#fafaf7] p-4 space-y-3">
              <h3 className="text-sm font-extrabold">Request simulated return, exchange, or replacement</h3>
              <select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs font-bold"
              >
                <option>Return — Size or fit issue</option>
                <option>Exchange — Request different size</option>
                <option>Replacement — Item arrived damaged (demo)</option>
                <option>Return — Changed mind (demo)</option>
              </select>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const line = order.lines.find((l) => l.sku === returnSku);
                    if (line) {
                      requestDemoReturn(order.id, line.sku, line.title, returnReason);
                    }
                    setReturnSku(null);
                  }}
                  className="rounded-xl bg-[#ffda24] px-4 py-2 text-xs font-extrabold"
                >
                  Submit return request
                </button>
                <button
                  type="button"
                  onClick={() => setReturnSku(null)}
                  className="rounded-xl border border-[#e5e6e1] bg-white px-4 py-2 text-xs font-bold"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {orderReturns.length > 0 && (
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <h3 className="text-sm font-extrabold">Return tracking (simulated)</h3>
              <ul className="mt-2 space-y-2 text-xs">
                {orderReturns.map((r) => (
                  <li key={r.id} className="flex justify-between gap-2 rounded-lg bg-[#fafaf7] p-2.5">
                    <span>
                      <strong>{r.title}</strong> — {r.reason}
                    </span>
                    <span className="font-extrabold capitalize text-[#13724c]">
                      {r.status.replaceAll("_", " ")}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Simulated Fulfilment Timeline */}
          <div className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <h2 className="text-base font-extrabold">Status timeline (simulated)</h2>
            <ol className="mt-3 space-y-3 border-l-2 border-[#e5e6e1] pl-4 text-xs">
              {order.timeline.map((ev, i) => (
                <li key={`${ev.at}-${i}`}>
                  <p className="font-extrabold text-[#191a16]">{ev.message}</p>
                  <p className="text-[#666962]">
                    {formatISTDateTime(ev.at)} IST · {ev.actor}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </div>

        {/* Summary & Cancellation */}
        <aside className="h-fit space-y-4 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#5c5f58]">
              Status
            </p>
            <p className="mt-1 text-sm font-extrabold capitalize">
              Fulfilment: {order.fulfilmentState.replaceAll("_", " ")}
            </p>
            <p className="text-sm font-extrabold text-[#13724c]">
              Payment:{" "}
              {order.paymentState === "cod_due"
                ? "Payment due (COD)"
                : order.paymentState === "captured"
                  ? "Simulated paid"
                  : order.paymentState.replaceAll("_", " ")}
            </p>
          </div>

          <div className="border-t border-[#e5e6e1] pt-3 text-xs">
            <p className="font-bold uppercase tracking-wider text-[#5c5f58]">
              Delivery snapshot
            </p>
            <p className="mt-1 font-bold">{order.addressSnapshot.recipient}</p>
            <p className="text-[#5c5f58]">
              {order.addressSnapshot.line1}, {order.addressSnapshot.locality},{" "}
              {order.addressSnapshot.city}, {order.addressSnapshot.state} —{" "}
              {order.addressSnapshot.pinCode}
            </p>
            <p className="text-[#5c5f58]">Mobile: {maskIndianMobile(order.addressSnapshot.phone)}</p>
          </div>

          <div className="space-y-1.5 border-t border-[#e5e6e1] pt-3 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Items at MRP</span>
              <span>{formatINR(order.mrpPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Subtotal</span>
              <span className="font-bold">{formatINR(order.subtotalPaise)}</span>
            </div>
            {order.discountPaise > 0 && (
              <div className="flex justify-between text-[#13724c]">
                <span>Coupon ({order.couponCode})</span>
                <span className="font-bold">−{formatINR(order.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Delivery</span>
              <span>{order.shippingPaise ? formatINR(order.shippingPaise) : "Free"}</span>
            </div>
            <div className="flex justify-between border-t border-[#d8d9d2] pt-2.5 text-base font-extrabold">
              <span>Total</span>
              <span>{formatINR(order.totalPaise)}</span>
            </div>
          </div>

          {canCancel && (
            <div className="no-print border-t border-[#e5e6e1] pt-3">
              {confirmCancel ? (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#9c3036]">
                    Confirm cancelling this demo order?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        cancelDemoOrder(order.id, "Cancelled by customer");
                        setConfirmCancel(false);
                      }}
                      className="flex-1 rounded-xl bg-[#9c3036] py-2 text-xs font-extrabold text-white"
                    >
                      Confirm cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(false)}
                      className="rounded-xl border border-[#e5e6e1] bg-white px-3 py-2 text-xs font-bold"
                    >
                      Keep
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#9c3036]/40 bg-white text-xs font-extrabold text-[#9c3036] hover:bg-[#fff4f4]"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel demo order
                </button>
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
