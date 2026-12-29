"use client";

import React, { useMemo, useState } from "react";
import { ShieldAlert } from "lucide-react";
import { formatINR, formatISTDateTime } from "@/lib/currency";
import { COUPON_RULES } from "@/lib/pricing";
import type { ApprovedConcept, CoverageSummary, Department } from "@/lib/types";
import { useStore, type CatalogIndexItem } from "./StoreProvider";

export function AdminClient({
  coverage,
  departments,
  concepts,
  products,
}: {
  coverage: CoverageSummary;
  departments: Department[];
  concepts: ApprovedConcept[];
  products: CatalogIndexItem[];
}) {
  const {
    paymentMode,
    state,
    getEffectivePrice,
    getEffectiveStock,
    isArchived,
    adminUpdateProduct,
    adminToggleCoupon,
    adminTransitionOrder,
    advanceDemoReturn,
  } = useStore();

  const [tab, setTab] = useState<
    "overview" | "products" | "orders" | "coupons" | "concepts" | "audit"
  >("overview");
  const [prodQuery, setProdQuery] = useState("");
  const [conceptFilter, setConceptFilter] = useState("");

  const metrics = useMemo(() => {
    const demoPaid = state.orders.filter(
      (o) => o.paymentState === "captured" && o.fulfilmentState !== "cancelled"
    );
    const codDue = state.orders.filter(
      (o) => o.paymentState === "cod_due" && o.fulfilmentState !== "cancelled"
    );
    const cancelled = state.orders.filter((o) => o.fulfilmentState === "cancelled");
    return {
      totalOrders: state.orders.length,
      demoPaidSum: demoPaid.reduce((s, o) => s + o.totalPaise, 0),
      codDueSum: codDue.reduce((s, o) => s + o.totalPaise, 0),
      cancelledCount: cancelled.length,
      openReturns: state.returns.filter((r) => r.status !== "refund_completed").length,
    };
  }, [state.orders, state.returns]);

  const filteredProducts = useMemo(() => {
    const q = prodQuery.trim().toLowerCase();
    const list = q
      ? products.filter(
          (p) =>
            p.id.toLowerCase().includes(q) ||
            p.title.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q)
        )
      : products;
    return list.slice(0, 25);
  }, [products, prodQuery]);

  const filteredConcepts = useMemo(() => {
    const q = conceptFilter.trim().toLowerCase();
    if (!q) return concepts;
    return concepts.filter(
      (c) =>
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.department.toLowerCase().includes(q) ||
        (c.collection ?? "").toLowerCase().includes(q)
    );
  }, [concepts, conceptFilter]);

  const scopeGaps = useMemo(
    () =>
      departments
        .map((d) => ({
          dept: d.display,
          missing: d.approvedScope.filter((g) => !(g in d.groups)),
        }))
        .filter((x) => x.missing.length > 0),
    [departments]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Admin console
          </h1>
          <p className="text-xs text-[#5c5f58]">
            {paymentMode === "demo"
              ? "Local-only simulated admin persona. Changes stay in this browser and have ZERO access to any connected database."
              : "Protected server-verified admin role required in connected mode."}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#fff9dd] px-3 py-1.5 text-xs font-extrabold text-[#5a460b]">
          <ShieldAlert className="h-3.5 w-3.5" />
          SAMPLE DATA ONLY
        </span>
      </div>

      {/* Tabs */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ["overview", "Dashboard"],
            ["products", "Products & Stock"],
            ["orders", "Orders & Returns"],
            ["coupons", "Coupons"],
            ["concepts", `Sourcing Queue (${concepts.length})`],
            ["audit", `Audit Log (${state.auditLog.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[42px] shrink-0 rounded-xl border px-3.5 text-xs font-extrabold ${
              tab === id
                ? "border-[#191a16] bg-[#191a16] text-white"
                : "border-[#e5e6e1] bg-white hover:bg-[#f6f6f3]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <p className="text-xs font-bold text-[#5c5f58]">Stocked catalogue</p>
              <p className="mt-1 text-2xl font-extrabold">{coverage.photos}</p>
              <p className="text-[11px] text-[#666962]">
                {coverage.variants} SKUs • {coverage.groups} groups
              </p>
            </div>
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <p className="text-xs font-bold text-[#5c5f58]">Demo paid volume</p>
              <p className="mt-1 text-2xl font-extrabold text-[#13724c]">
                {formatINR(metrics.demoPaidSum)}
              </p>
              <p className="text-[11px] text-[#666962]">Simulated only</p>
            </div>
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <p className="text-xs font-bold text-[#5c5f58]">COD payment due</p>
              <p className="mt-1 text-2xl font-extrabold text-[#8a6500]">
                {formatINR(metrics.codDueSum)}
              </p>
              <p className="text-[11px] text-[#666962]">Simulated COD</p>
            </div>
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <p className="text-xs font-bold text-[#5c5f58]">Orders / Returns</p>
              <p className="mt-1 text-2xl font-extrabold">
                {metrics.totalOrders} / {metrics.openReturns}
              </p>
              <p className="text-[11px] text-[#666962]">
                {metrics.cancelledCount} cancelled
              </p>
            </div>
          </div>

          <section className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-5">
            <h2 className="text-base font-extrabold">
              Expansion pipeline (disabled by default)
            </h2>
            <p className="mt-1 text-xs text-[#5c5f58]">
              Target milestone: 100 distinct verified photos per department (2,100 total —
              1,050 additional verified photos needed). Run{" "}
              <code className="rounded bg-white px-1.5 py-0.5 font-mono">
                npm run validate:expansion
              </code>{" "}
              for a local dry-run report.
            </p>
          </section>

          <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5">
            <h2 className="text-base font-extrabold">
              Approved merchandising scope gaps (no empty links created)
            </h2>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 text-xs">
              {scopeGaps.map((g) => (
                <div key={g.dept} className="rounded-xl border border-[#efefec] bg-[#fafaf7] p-3">
                  <p className="font-extrabold">{g.dept}</p>
                  <p className="mt-1 text-[#5c5f58]">{g.missing.join(", ")}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {tab === "products" && (
        <div className="space-y-4">
          <input
            type="search"
            value={prodQuery}
            onChange={(e) => setProdQuery(e.target.value)}
            placeholder="Search by ID (e.g. DLT-032), title, or department"
            className="h-11 w-full max-w-md rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm"
          />
          <div className="overflow-x-auto rounded-2xl border border-[#e5e6e1] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="border-b border-[#e5e6e1] bg-[#fafaf7] uppercase tracking-wider text-[#5c5f58]">
                <tr>
                  <th className="p-3">ID</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Price</th>
                  <th className="p-3">Total stock</th>
                  <th className="p-3">State</th>
                  <th className="p-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efefec]">
                {filteredProducts.map((p) => {
                  const eff = getEffectivePrice(p);
                  const totalStock = p.variants.reduce(
                    (s, v) => s + getEffectiveStock(p.id, v.sku, v.stock),
                    0
                  );
                  const arch = isArchived(p.id);
                  return (
                    <tr key={p.id}>
                      <td className="p-3 font-bold">{p.id}</td>
                      <td className="p-3">
                        <span className="font-extrabold">{p.title}</span>
                        <span className="block text-[#5c5f58]">{p.category}</span>
                      </td>
                      <td className="p-3 font-bold">{formatINR(eff)}</td>
                      <td className="p-3">{totalStock}</td>
                      <td className="p-3">
                        <span
                          className={`rounded px-2 py-0.5 font-bold ${
                            arch
                              ? "bg-[#fff4f4] text-[#9c3036]"
                              : "bg-[#eaf6ef] text-[#13724c]"
                          }`}
                        >
                          {arch ? "Archived" : "Active"}
                        </span>
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const first = p.variants[0];
                              if (!first) return;
                              const cur = getEffectiveStock(p.id, first.sku, first.stock);
                              adminUpdateProduct(
                                p.id,
                                { stockBySku: { [first.sku]: cur + 5 } },
                                `Added +5 demo stock to ${first.sku}`
                              );
                            }}
                            className="rounded-lg border border-[#e5e6e1] px-2.5 py-1 font-bold hover:bg-[#f6f6f3]"
                          >
                            +5 stock
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              adminUpdateProduct(
                                p.id,
                                { archived: !arch },
                                `${arch ? "Restored" : "Archived"} ${p.id} (history preserved)`
                              )
                            }
                            className="rounded-lg border border-[#e5e6e1] px-2.5 py-1 font-bold text-[#9c3036]"
                          >
                            {arch ? "Restore" : "Archive"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-4">
          {state.orders.length === 0 ? (
            <p className="rounded-2xl border border-[#e5e6e1] bg-white p-6 text-sm text-[#5c5f58]">
              No demo orders yet.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#e5e6e1] bg-white">
              <table className="w-full min-w-[700px] border-collapse text-left text-xs">
                <thead className="border-b border-[#e5e6e1] bg-[#fafaf7] uppercase tracking-wider text-[#5c5f58]">
                  <tr>
                    <th className="p-3">Ref</th>
                    <th className="p-3">Total</th>
                    <th className="p-3">Payment</th>
                    <th className="p-3">Fulfilment</th>
                    <th className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#efefec]">
                  {state.orders.map((o) => (
                    <tr key={o.id}>
                      <td className="p-3 font-extrabold">{o.orderRef}</td>
                      <td className="p-3 font-bold">{formatINR(o.totalPaise)}</td>
                      <td className="p-3">{o.paymentState}</td>
                      <td className="p-3 capitalize">{o.fulfilmentState}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {o.fulfilmentState !== "delivered" &&
                            o.fulfilmentState !== "cancelled" && (
                              <button
                                type="button"
                                onClick={() =>
                                  adminTransitionOrder(
                                    o.id,
                                    "delivered",
                                    o.paymentState === "cod_due" ? "cod_collected" : undefined,
                                    "Marked delivered in local demo admin"
                                  )
                                }
                                className="rounded-lg bg-[#eaf6ef] px-2.5 py-1 font-bold text-[#13724c]"
                              >
                                Mark delivered
                              </button>
                            )}
                          {o.paymentState === "cod_due" && (
                            <button
                              type="button"
                              onClick={() =>
                                adminTransitionOrder(
                                  o.id,
                                  o.fulfilmentState,
                                  "cod_collected",
                                  "Simulated COD collection logged"
                                )
                              }
                              className="rounded-lg bg-[#fff9dd] px-2.5 py-1 font-bold text-[#5a460b]"
                            >
                              Collect COD
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {state.returns.length > 0 && (
            <div className="rounded-2xl border border-[#e5e6e1] bg-white p-4">
              <h3 className="text-sm font-extrabold">Return requests</h3>
              <div className="mt-2 space-y-2 text-xs">
                {state.returns.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#fafaf7] p-3"
                  >
                    <span>
                      <strong>{r.orderRef}</strong> · {r.title} · {r.reason} (
                      <strong>{r.status}</strong>)
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => advanceDemoReturn(r.id, "approved")}
                        className="rounded bg-white border border-[#d5d6d0] px-2 py-1 font-bold"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => advanceDemoReturn(r.id, "refund_completed")}
                        className="rounded bg-[#eaf6ef] px-2 py-1 font-bold text-[#13724c]"
                      >
                        Complete refund
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "coupons" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {COUPON_RULES.map((c) => {
            const paused = state.disabledCoupons.includes(c.code);
            return (
              <div
                key={c.code}
                className="rounded-2xl border border-[#e5e6e1] bg-white p-4 space-y-2"
              >
                <p className="text-base font-extrabold">{c.code}</p>
                <p className="text-xs text-[#5c5f58]">{c.description}</p>
                <button
                  type="button"
                  onClick={() => adminToggleCoupon(c.code, paused)}
                  className={`rounded-xl px-4 py-2 text-xs font-extrabold ${
                    paused
                      ? "bg-[#eaf6ef] text-[#13724c]"
                      : "border border-[#9c3036]/40 text-[#9c3036]"
                  }`}
                >
                  {paused ? "Enable coupon" : "Pause coupon"}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === "concepts" && (
        <div id="concepts" className="space-y-4">
          <p className="text-xs text-[#5c5f58]">
            100 unpublished approved concepts (DLT-101 to DLT-200). These remain strictly out of
            shopping results and search until verified rights-cleared photos are added.
          </p>
          <input
            type="search"
            value={conceptFilter}
            onChange={(e) => setConceptFilter(e.target.value)}
            placeholder="Filter concepts (e.g. Marvel, Fashion, DLT-101)"
            className="h-11 w-full max-w-md rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm"
          />
          <div className="overflow-x-auto rounded-2xl border border-[#e5e6e1] bg-white">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead className="border-b border-[#e5e6e1] bg-[#fafaf7] uppercase tracking-wider text-[#5c5f58]">
                <tr>
                  <th className="p-3">ID</th>
                  <th className="p-3">Concept name</th>
                  <th className="p-3">Dept / Type</th>
                  <th className="p-3">Audience</th>
                  <th className="p-3">Collection</th>
                  <th className="p-3">Choices</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#efefec]">
                {filteredConcepts.map((c) => (
                  <tr key={c.id}>
                    <td className="p-3 font-bold">{c.id}</td>
                    <td className="p-3 font-extrabold">{c.name}</td>
                    <td className="p-3">
                      {c.department} / {c.type}
                    </td>
                    <td className="p-3">{c.audience}</td>
                    <td className="p-3">{c.collection ?? "—"}</td>
                    <td className="p-3 text-[#5c5f58]">{c.selection}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="space-y-2">
          {state.auditLog.length === 0 ? (
            <p className="rounded-2xl border border-[#e5e6e1] bg-white p-5 text-sm text-[#5c5f58]">
              No admin actions recorded yet.
            </p>
          ) : (
            state.auditLog.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5e6e1] bg-white p-3 text-xs"
              >
                <span>
                  <strong>{a.action}</strong> on {a.entityId}: {a.summary}
                </span>
                <span className="text-[#666962]">
                  {formatISTDateTime(a.at)} IST · {a.actor}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
