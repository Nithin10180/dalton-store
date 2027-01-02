"use client";

import React, { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Gift, Lock, MapPin, ShieldAlert } from "lucide-react";
import { formatINR } from "@/lib/currency";
import { calculateQuote } from "@/lib/pricing";
import { INDIAN_PIN_REGEX, lookupDeliveryZone } from "@/lib/serviceability";
import { maskIndianMobile, normalizeIndianMobile } from "@/lib/phone";
import type { Address, PaymentMethod } from "@/lib/types";
import { useAuth } from "@/components/AuthProvider";
import { useStore } from "@/components/StoreProvider";

const PAYMENT_METHODS: { id: PaymentMethod; label: string; sub: string }[] = [
  { id: "upi", label: "UPI", sub: "Provider-hosted or simulated UPI" },
  { id: "credit_card", label: "Credit card", sub: "No card data collected here" },
  { id: "debit_card", label: "Debit card", sub: "No card data collected here" },
  { id: "netbanking", label: "Net banking", sub: "Provider-hosted bank prompt" },
  { id: "wallet", label: "Wallet", sub: "Provider-hosted wallet debit" },
  { id: "cod", label: "Cash on delivery", sub: "Shows Payment due" },
];

interface RazorpayCheckoutResponse {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

interface RazorpayInstance {
  open: () => void;
  on: (event: string, handler: (res: { error?: { description?: string } }) => void) => void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function CheckoutInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const isBuyNow = sp.get("intent") === "buy_now";

  const { authenticated, user } = useAuth();
  const {
    hydrated,
    paymentMode,
    state,
    resolvePricedItems,
    disabledCouponSet,
    saveAddress,
    updateCheckoutDraft,
    updateGiftOptions,
    setCoupon,
    placeDemoOrder,
    rotateIdempotencyKey,
  } = useStore();

  const [showNewAddr, setShowNewAddr] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: "Home" as "Home" | "Work" | "Other",
    recipient: "",
    phone: "",
    line1: "",
    locality: "",
    city: "Bengaluru",
    state: "Karnataka",
    pinCode: "",
  });
  const [addrError, setAddrError] = useState("");
  const [checkoutError, setCheckoutError] = useState("");
  const [failedBanner, setFailedBanner] = useState(false);
  const [razorpayStatus, setRazorpayStatus] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);

  const sourceLines = useMemo(() => {
    if (isBuyNow) return state.buyNow ?? [];
    const deselected = new Set(state.deselectedCartSkus);
    return state.cart.filter((l) => !deselected.has(l.sku));
  }, [isBuyNow, state.buyNow, state.cart, state.deselectedCartSkus]);

  const activeCoupon = isBuyNow ? state.buyNowCoupon : state.coupon;
  const items = useMemo(
    () => resolvePricedItems(sourceLines),
    [resolvePricedItems, sourceLines]
  );
  const quote = useMemo(
    () => calculateQuote(items, activeCoupon, disabledCouponSet),
    [items, activeCoupon, disabledCouponSet]
  );

  const selectedAddress: Address | null =
    state.addresses.find((a) => a.id === state.checkoutDraft.addressId) ??
    state.addresses.find((a) => a.isDefault) ??
    state.addresses[0] ??
    null;

  const zoneStatus = selectedAddress
    ? lookupDeliveryZone(selectedAddress.pinCode)
    : null;

  if (!hydrated) {
    return <div className="h-64 animate-pulse rounded-3xl bg-[#f6f6f3]" />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#efefec] bg-[#fafaf7] p-8 text-center">
        <h1 className="text-2xl font-extrabold">Nothing to check out</h1>
        <p className="mt-2 text-sm text-[#5c5f58]">
          Empty checkout is blocked. Select or add products in your cart first.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold text-[#191a16]"
        >
          Back to store
        </Link>
      </div>
    );
  }

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const normPhone = normalizeIndianMobile(addrForm.phone);
    if (!normPhone) {
      setAddrError("Enter a valid 10-digit Indian mobile number or +91 form (starting with 6–9).");
      return;
    }
    if (!INDIAN_PIN_REGEX.test(addrForm.pinCode.trim())) {
      setAddrError("Enter a valid 6-digit Indian PIN code (starting with 1–9).");
      return;
    }
    const zone = lookupDeliveryZone(addrForm.pinCode.trim());
    saveAddress({
      ...addrForm,
      phone: normPhone,
      pinCode: addrForm.pinCode.trim(),
      city: zone.zone?.city ?? addrForm.city.trim(),
      state: zone.zone?.state ?? addrForm.state.trim(),
      isDefault: true,
    });
    setAddrError("");
    setShowNewAddr(false);
  };

  const handleRazorpayTestFlow = async () => {
    if (!selectedAddress) return;
    if (!authenticated) {
      router.push(`/account/login?next=${encodeURIComponent(isBuyNow ? "/checkout?intent=buy_now" : "/checkout")}`);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);
    setCheckoutError("");
    setFailedBanner(false);
    setRazorpayStatus("Creating verified test order on server…");

    try {
      const orderRes = await fetch("/api/checkout/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: state.checkoutDraft.idempotencyKey,
          intent: isBuyNow ? "buy_now" : "cart",
          paymentMethod: state.checkoutDraft.paymentMethod,
          couponCode: activeCoupon || null,
          items: sourceLines.map((l) => ({ sku: l.sku, quantity: l.quantity })),
          address: {
            label: selectedAddress.label,
            recipient: selectedAddress.recipient,
            phone: selectedAddress.phone,
            line1: selectedAddress.line1,
            line2: selectedAddress.line2,
            locality: selectedAddress.locality,
            landmark: selectedAddress.landmark,
            city: selectedAddress.city,
            state: selectedAddress.state,
            pinCode: selectedAddress.pinCode,
          },
        }),
      });

      const orderBody = (await orderRes.json().catch(() => null)) as {
        error?: string;
        orderId?: string;
        orderRef?: string;
        totalPaise?: number;
        key?: string;
        razorpayOrderId?: string;
        paymentState?: string;
      } | null;

      if (!orderRes.ok || !orderBody?.orderId) {
        submittingRef.current = false;
        setSubmitting(false);
        setRazorpayStatus("");
        setCheckoutError(
          orderBody?.error ??
            "Could not create connected Razorpay Test order. Verify test credentials are configured on the server."
        );
        return;
      }

      if (state.checkoutDraft.paymentMethod === "cod") {
        rotateIdempotencyKey();
        router.push(`/orders/${orderBody.orderId}?placed=1&mode=razorpay_test`);
        return;
      }

      if (!orderBody.key || !orderBody.razorpayOrderId) {
        submittingRef.current = false;
        setSubmitting(false);
        setRazorpayStatus("");
        setCheckoutError("Provider order ID was not returned by server.");
        return;
      }

      setRazorpayStatus("Opening Razorpay Test Mode checkout…");
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        submittingRef.current = false;
        setSubmitting(false);
        setRazorpayStatus("");
        setCheckoutError("Could not load Razorpay Checkout script. Check your network and retry.");
        return;
      }

      const rzp = new window.Razorpay({
        key: orderBody.key,
        amount: orderBody.totalPaise,
        currency: "INR",
        name: "DALTON Store (Test Mode)",
        description: `Order ${orderBody.orderRef ?? ""}`,
        order_id: orderBody.razorpayOrderId,
        prefill: {
          name: selectedAddress.recipient,
          email: user?.email ?? undefined,
          contact: selectedAddress.phone,
        },
        theme: { color: "#ffda24" },
        modal: {
          ondismiss: () => {
            submittingRef.current = false;
            setSubmitting(false);
            setRazorpayStatus("Checkout closed before payment completed. No funds were captured.");
          },
        },
        handler: async (response: RazorpayCheckoutResponse) => {
          setRazorpayStatus("Verifying payment signature and capture status with server…");
          try {
            const verifyRes = await fetch("/api/payments/razorpay/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                orderId: orderBody.orderId,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });
            const verifyData = (await verifyRes.json().catch(() => null)) as {
              outcome?: string;
              error?: string;
            } | null;
            if (!verifyRes.ok) {
              setCheckoutError(verifyData?.error ?? "Server verification failed. Check order status.");
              submittingRef.current = false;
              setSubmitting(false);
              setRazorpayStatus("");
              return;
            }
            rotateIdempotencyKey();
            router.push(
              `/orders/${orderBody.orderId}?placed=1&outcome=${encodeURIComponent(verifyData?.outcome ?? "pending")}`
            );
          } catch {
            setRazorpayStatus("Verification request interrupted. Refresh order history to confirm webhook settlement.");
            submittingRef.current = false;
            setSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", (evt) => {
        submittingRef.current = false;
        setSubmitting(false);
        setRazorpayStatus("");
        setFailedBanner(true);
        setCheckoutError(evt.error?.description ?? "Test payment failed. You can retry safely.");
      });

      rzp.open();
    } catch {
      submittingRef.current = false;
      setSubmitting(false);
      setRazorpayStatus("");
      setCheckoutError("Network error contacting order endpoint. No payment was simulated.");
    }
  };

  const handlePlaceOrder = (outcome: "captured" | "pending" | "cod_due") => {
    if (submittingRef.current || submitting) return;
    setCheckoutError("");
    setFailedBanner(false);

    if (!selectedAddress) {
      setCheckoutError("Select or add a delivery address.");
      return;
    }
    if (!zoneStatus?.serviceable) {
      setCheckoutError(
        zoneStatus?.message ?? "Selected PIN code is outside example demo delivery zones."
      );
      return;
    }

    if (paymentMode === "razorpay_test") {
      void handleRazorpayTestFlow();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const res = placeDemoOrder({
      intent: isBuyNow ? "buy_now" : "cart",
      address: selectedAddress,
      paymentMethod: state.checkoutDraft.paymentMethod,
      outcome,
      idempotencyKey: state.checkoutDraft.idempotencyKey,
    });

    if (!res.order) {
      submittingRef.current = false;
      setSubmitting(false);
      setCheckoutError(res.error ?? "Unable to place demo order.");
      return;
    }

    router.push(`/orders/${res.order.id}?placed=1`);
  };

  const isCod = state.checkoutDraft.paymentMethod === "cod";

  return (
    <div className="space-y-5 pb-28 lg:pb-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            {isBuyNow ? "Buy now checkout" : "Checkout"}
          </h1>
          <p className="text-xs text-[#5c5f58]">
            {paymentMode === "demo"
              ? "Offline simulation (PAYMENT_MODE=demo) • No money moves • Never enter real card/UPI PINs"
              : "Connected Razorpay Test Mode • Provider-hosted sandbox checkout"}
          </p>
        </div>
        <Link href="/cart" className="text-xs font-extrabold underline underline-offset-4">
          Back to cart
        </Link>
      </div>

      <div className="flex items-start gap-2.5 rounded-2xl border border-[#e5cf5f] bg-[#fff9dd] px-4 py-3 text-xs font-semibold text-[#4e3e08]">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          {paymentMode === "demo"
            ? "Simulated checkout only: choose success, failure, pending, or Cash on Delivery (payment due). No external payment gateway runs in demo mode."
            : "Connected Test Mode: live keys are rejected and payments are verified server-side via HMAC signature and provider fetch."}
        </span>
      </div>

      {razorpayStatus && (
        <div role="status" className="rounded-2xl border border-[#e5e6e1] bg-[#fafaf7] px-4 py-3 text-xs font-bold">
          {razorpayStatus}
        </div>
      )}

      {failedBanner && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#e5a8ab] bg-[#fff4f4] px-4 py-3 text-xs font-bold text-[#9c3036]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Payment failed. No order was captured and your basket is intact. Choose retry below or
            switch to Cash on Delivery.
          </span>
        </div>
      )}

      {checkoutError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#e5a8ab] bg-[#fff4f4] px-4 py-3 text-xs font-bold text-[#9c3036]"
        >
          {checkoutError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {/* 1. Delivery Address */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <MapPin className="h-4 w-4" /> 1. Sample delivery address
              </h2>
              <button
                type="button"
                onClick={() => setShowNewAddr((v) => !v)}
                className="text-xs font-extrabold underline underline-offset-2"
              >
                {showNewAddr ? "Cancel" : "+ Add address"}
              </button>
            </div>

            <div className="mt-3 space-y-2.5">
              {state.addresses.map((addr) => {
                const active = selectedAddress?.id === addr.id;
                const z = lookupDeliveryZone(addr.pinCode);
                return (
                  <label
                    key={addr.id}
                    className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 text-sm transition-colors ${
                      active
                        ? "border-[#191a16] bg-[#fff9dd]/50"
                        : "border-[#e5e6e1] hover:bg-[#fafaf7]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="checkout-address"
                      checked={active}
                      onChange={() => updateCheckoutDraft({ addressId: addr.id })}
                      className="mt-1 h-4 w-4 accent-[#191a16]"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="font-extrabold">
                        {addr.recipient}{" "}
                        <span className="ml-1 rounded bg-[#f6f6f3] px-1.5 py-0.5 text-[10.5px] font-bold">
                          {addr.label}
                        </span>
                      </p>
                      <p className="text-xs text-[#5c5f58]">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ""}, {addr.locality},{" "}
                        {addr.city}, {addr.state} — {addr.pinCode}
                      </p>
                      <p className="text-xs text-[#5c5f58]">
                        Delivery contact (unverified): {maskIndianMobile(addr.phone)}
                      </p>
                      <p className={`mt-1 text-[11px] font-bold ${z.serviceable ? "text-[#13724c]" : "text-[#9c3036]"}`}>
                        {z.message}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>

            {showNewAddr && (
              <form onSubmit={handleSaveAddress} className="mt-4 grid grid-cols-1 gap-3 border-t border-[#efefec] pt-4 sm:grid-cols-2">
                <input required placeholder="Recipient name" value={addrForm.recipient} onChange={(e) => setAddrForm((f) => ({ ...f, recipient: e.target.value }))} className="h-11 rounded-xl border border-[#d5d6d0] px-3 text-sm" />
                <input required type="tel" maxLength={16} placeholder="10-digit mobile or +91 form" value={addrForm.phone} onChange={(e) => setAddrForm((f) => ({ ...f, phone: e.target.value }))} className="h-11 rounded-xl border border-[#d5d6d0] px-3 text-sm" />
                <input required placeholder="Address line 1" value={addrForm.line1} onChange={(e) => setAddrForm((f) => ({ ...f, line1: e.target.value }))} className="h-11 rounded-xl border border-[#d5d6d0] px-3 text-sm sm:col-span-2" />
                <input required placeholder="Locality" value={addrForm.locality} onChange={(e) => setAddrForm((f) => ({ ...f, locality: e.target.value }))} className="h-11 rounded-xl border border-[#d5d6d0] px-3 text-sm" />
                <input required inputMode="numeric" maxLength={6} placeholder="6-digit PIN (e.g. 560068)" value={addrForm.pinCode} onChange={(e) => setAddrForm((f) => ({ ...f, pinCode: e.target.value.replace(/\D/g, "") }))} className="h-11 rounded-xl border border-[#d5d6d0] px-3 text-sm" />
                {addrError && <p className="text-xs font-bold text-[#9c3036] sm:col-span-2">{addrError}</p>}
                <button type="submit" className="min-h-[44px] rounded-xl bg-[#191a16] px-4 text-xs font-extrabold text-white sm:col-span-2">
                  Save sample address
                </button>
              </form>
            )}
          </section>

          {/* 2. Review Items + Gift / Delivery preferences */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-4">
            <h2 className="text-base font-extrabold">2. Review items ({items.length} lines)</h2>
            <div className="divide-y divide-[#efefec]">
              {items.map((item) => (
                <div key={item.sku} className="flex items-center gap-3 py-3">
                  <img src={item.image} alt={item.imageAlt} className="h-14 w-14 shrink-0 rounded-xl bg-[#f6f6f3] object-contain p-1" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-extrabold">{item.title}</p>
                    <p className="text-xs text-[#5c5f58]">
                      {item.variantLabel} · Qty {item.quantity} · {formatINR(item.pricePaise)} each
                    </p>
                  </div>
                  <span className="whitespace-nowrap text-sm font-extrabold">
                    {formatINR(item.pricePaise * item.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-[#efefec] bg-[#fafaf7] p-3.5 space-y-2.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-extrabold">
                <input
                  type="checkbox"
                  checked={state.giftOptions.enabled}
                  onChange={(e) => updateGiftOptions({ enabled: e.target.checked })}
                  className="h-4 w-4 accent-[#191a16]"
                />
                <Gift className="h-4 w-4" /> Free demo gift note / wrapping preference
              </label>
              {state.giftOptions.enabled && (
                <input
                  type="text"
                  maxLength={140}
                  value={state.giftOptions.message}
                  onChange={(e) => updateGiftOptions({ message: e.target.value })}
                  placeholder="Optional gift message (stored locally for demo)"
                  className="h-10 w-full rounded-xl border border-[#d5d6d0] bg-white px-3 text-xs"
                />
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="font-bold text-[#5c5f58]">Delivery window:</span>
                {(
                  [
                    ["standard", "Standard"],
                    ["weekend", "Weekend preferred"],
                    ["morning", "Morning slot"],
                  ] as const
                ).map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => updateGiftOptions({ deliveryPreference: val })}
                    className={`rounded-lg px-2.5 py-1 font-bold ${
                      state.giftOptions.deliveryPreference === val
                        ? "bg-[#191a16] text-white"
                        : "border border-[#d5d6d0] bg-white text-[#5c5f58]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Payment Method */}
          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold">
              <Lock className="h-4 w-4" /> 3. Payment method (zero card data collected)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = state.checkoutDraft.paymentMethod === pm.id;
                return (
                  <label
                    key={pm.id}
                    className={`flex min-h-[54px] cursor-pointer items-start gap-2.5 rounded-2xl border p-3 transition-colors ${
                      active ? "border-[#191a16] bg-[#fff9dd]" : "border-[#e5e6e1] hover:bg-[#fafaf7]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="pay-method"
                      checked={active}
                      onChange={() => updateCheckoutDraft({ paymentMethod: pm.id })}
                      className="mt-0.5 h-4 w-4 accent-[#191a16]"
                    />
                    <span>
                      <span className="block text-sm font-extrabold">{pm.label}</span>
                      <span className="block text-[11px] text-[#5c5f58]">{pm.sub}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Order Summary & Final Action */}
        <aside className="h-fit space-y-4 rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5 lg:sticky lg:top-[132px]">
          <h2 className="text-base font-extrabold">Order summary</h2>

          {quote.bestCoupon && !quote.couponCode && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fff9dd] p-2.5 text-xs">
              <span className="font-bold text-[#4e3e08]">
                {quote.bestCoupon.code} saves {formatINR(quote.bestCoupon.discountPaise)}
              </span>
              <button
                type="button"
                onClick={() => setCoupon(quote.bestCoupon!.code, isBuyNow)}
                className="rounded-lg bg-[#ffda24] px-2.5 py-1 font-extrabold text-[#191a16]"
              >
                Apply
              </button>
            </div>
          )}

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Items at MRP</span>
              <span>{formatINR(quote.mrpPaise)}</span>
            </div>
            <div className="flex justify-between text-[#13724c]">
              <span>Product savings</span>
              <span className="font-bold">−{formatINR(quote.itemSavingsPaise)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Selling subtotal</span>
              <span className="font-bold">{formatINR(quote.subtotalPaise)}</span>
            </div>
            {quote.discountPaise > 0 && (
              <div className="flex justify-between text-[#13724c]">
                <span>Coupon ({quote.couponCode})</span>
                <span className="font-bold">−{formatINR(quote.discountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-[#5c5f58]">Delivery</span>
              <span className="font-bold">
                {quote.shippingPaise ? formatINR(quote.shippingPaise) : "Free"}
              </span>
            </div>
            <div className="flex justify-between border-t border-[#d8d9d2] pt-3 text-lg font-extrabold">
              <span>Payable total</span>
              <span data-testid="checkout-total">{formatINR(quote.totalPaise)}</span>
            </div>
          </div>

          <div className="hidden space-y-2 lg:block">
            <button
              type="button"
              disabled={submitting || !zoneStatus?.serviceable}
              onClick={() => handlePlaceOrder(isCod ? "cod_due" : "captured")}
              data-testid="checkout-submit-btn"
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#ffda24] text-sm font-extrabold text-[#191a16] hover:bg-[#ffce00] disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              {submitting
                ? "Processing…"
                : paymentMode === "razorpay_test"
                  ? isCod
                    ? `Place test COD · ${formatINR(quote.totalPaise)}`
                    : `Pay with Razorpay Test · ${formatINR(quote.totalPaise)}`
                  : isCod
                    ? `Place demo COD order · ${formatINR(quote.totalPaise)}`
                    : `Simulate payment · ${formatINR(quote.totalPaise)}`}
            </button>

            {paymentMode === "demo" && !isCod && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setFailedBanner(true)}
                  className="min-h-[40px] rounded-xl border border-[#e5e6e1] bg-white text-xs font-bold text-[#9c3036] hover:bg-[#fff4f4]"
                >
                  Simulate failure
                </button>
                <button
                  type="button"
                  disabled={submitting || !zoneStatus?.serviceable}
                  onClick={() => handlePlaceOrder("pending")}
                  className="min-h-[40px] rounded-xl border border-[#e5e6e1] bg-white text-xs font-bold text-[#5a460b] hover:bg-[#fff9dd]"
                >
                  Simulate pending
                </button>
              </div>
            )}
          </div>
        </aside>
      </div>

      {/* Mobile / Tablet single sticky checkout bar */}
      <div className="no-print fixed bottom-0 left-0 right-0 z-40 border-t border-[#e5e6e1] bg-white px-3 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(0,0,0,0.06)] lg:hidden">
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="block text-[10.5px] font-bold text-[#5c5f58]">Payable total</span>
            <span className="text-lg font-extrabold">{formatINR(quote.totalPaise)}</span>
          </div>
          <div className="flex items-center gap-2">
            {paymentMode === "demo" && !isCod && (
              <button
                type="button"
                onClick={() => setFailedBanner(true)}
                className="min-h-[44px] rounded-xl border border-[#e5e6e1] px-2.5 text-[11px] font-bold text-[#9c3036]"
              >
                Fail test
              </button>
            )}
            <button
              type="button"
              disabled={submitting || !zoneStatus?.serviceable}
              onClick={() => handlePlaceOrder(isCod ? "cod_due" : "captured")}
              className="min-h-[44px] rounded-xl bg-[#ffda24] px-4 text-xs font-extrabold text-[#191a16] disabled:opacity-45"
            >
              {submitting
                ? "Placing…"
                : paymentMode === "razorpay_test"
                  ? isCod
                    ? "Place test COD"
                    : "Razorpay Test"
                  : isCod
                    ? "Place COD order"
                    : "Simulate pay"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-3xl bg-[#f6f6f3]" />}>
      <CheckoutInner />
    </Suspense>
  );
}
