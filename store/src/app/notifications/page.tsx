"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { formatISTDateTime } from "@/lib/currency";
import { useStore } from "@/components/StoreProvider";

export default function NotificationsPage() {
  const {
    state,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    updateNotificationPrefs,
  } = useStore();
  const [filter, setFilter] = useState<"all" | "unread">("all");

  const list =
    filter === "unread"
      ? state.notifications.filter((n) => !n.read)
      : state.notifications;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            <Bell className="h-6 w-6" /> Notification Centre
          </h1>
          <p className="text-xs text-[#5c5f58]">
            Order updates, payment confirmations, alerts, and DALTON Rewards activity.
          </p>
        </div>
        {state.notifications.length > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#e5e6e1] bg-white px-3.5 text-xs font-extrabold hover:bg-[#f6f6f3]"
          >
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      <div className="flex gap-2">
        {(["all", "unread"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[38px] rounded-xl px-4 text-xs font-extrabold capitalize ${
              filter === tab
                ? "bg-[#191a16] text-white"
                : "border border-[#e5e6e1] bg-white text-[#5c5f58]"
            }`}
          >
            {tab} ({tab === "unread" ? state.notifications.filter((n) => !n.read).length : state.notifications.length})
          </button>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="rounded-3xl border border-[#e5e6e1] bg-[#fafaf7] p-8 text-center">
          <Bell className="mx-auto h-9 w-9 text-[#5c5f58]" />
          <p className="mt-2 text-sm font-extrabold">You are all caught up</p>
          <p className="mt-1 text-xs text-[#5c5f58]">
            Place a demo order or enable a price-drop alert to see real updates here.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {list.map((n) => (
            <li
              key={n.id}
              className={`flex items-start justify-between gap-3 rounded-2xl border p-4 ${
                n.read
                  ? "border-[#e5e6e1] bg-white"
                  : "border-[#e5cf5f] bg-[#fffdf0]"
              }`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-[#d62f45]" />}
                  <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#5c5f58]">
                    {n.category.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="text-sm font-extrabold">{n.title}</p>
                <p className="text-xs text-[#5c5f58]">{n.body}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-[#666962]">
                  <span>{formatISTDateTime(n.createdAt)} IST</span>
                  {n.href && (
                    <Link
                      href={n.href}
                      onClick={() => markNotificationRead(n.id)}
                      className="font-bold text-[#191a16] underline"
                    >
                      Open details
                    </Link>
                  )}
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(n.id)}
                      className="font-bold text-[#13724c] hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Delete notification ${n.title}`}
                onClick={() => deleteNotification(n.id)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#9c3036] hover:bg-[#fff4f4]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <section className="rounded-3xl border border-[#e5e6e1] bg-white p-5 space-y-3">
        <h2 className="text-base font-extrabold">Notification preferences</h2>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
          {(
            [
              ["orders", "Order & delivery updates"],
              ["offers", "Coupons & promo offers"],
              ["alerts", "Price-drop & stock alerts"],
              ["support", "Support ticket replies"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#efefec] p-3 font-bold"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={state.notificationPrefs[key]}
                onChange={(e) => updateNotificationPrefs({ [key]: e.target.checked })}
                className="h-4 w-4 accent-[#191a16]"
              />
            </label>
          ))}
        </div>
      </section>
    </div>
  );
}
