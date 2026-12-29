"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { PhotoSource } from "@/lib/types";

export function CreditsClient({ sources }: { sources: PhotoSource[] }) {
  const [q, setQ] = useState("");
  const [provider, setProvider] = useState("All");
  const [limit, setLimit] = useState(50);

  const providers = useMemo(
    () => ["All", ...new Set(sources.map((s) => s.provider)).values()],
    [sources]
  );

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    return sources.filter((s) => {
      if (provider !== "All" && s.provider !== provider) return false;
      if (!query) return true;
      return (
        s.id.toLowerCase().includes(query) ||
        s.title.toLowerCase().includes(query) ||
        s.author.toLowerCase().includes(query) ||
        s.provider.toLowerCase().includes(query)
      );
    });
  }, [sources, q, provider]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Photo credits &amp; licences ({sources.length})
        </h1>
        <p className="mt-1 text-xs leading-relaxed text-[#5c5f58] sm:text-sm">
          Amazon Berkeley Objects photographs are attributed to <strong>Amazon.com</strong> and
          dataset builders (Matthieu Guillaumin, Thomas Dideriksen, Kenan Deng, Himanshu Arora,
          Jasmine Collins, Jitendra Malik) under CC BY 4.0. Images were resized where needed and
          encoded as WebP. Wikimedia Commons, Met Museum, Unsplash, Pexels, and Burst terms are
          retained individually below.
        </p>
        <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold">
          <a href="/licenses/ABO-CC-BY-4.0.txt" className="rounded-lg border border-[#e5e6e1] bg-white px-3 py-1.5 hover:bg-[#fff9dd]">
            ABO CC BY 4.0
          </a>
          <a href="/licenses/ABO-README.md" className="rounded-lg border border-[#e5e6e1] bg-white px-3 py-1.5 hover:bg-[#fff9dd]">
            ABO README
          </a>
          <a href="/licenses/Lucide.txt" className="rounded-lg border border-[#e5e6e1] bg-white px-3 py-1.5 hover:bg-[#fff9dd]">
            Lucide licence
          </a>
          <a href="/licenses/Plus-Jakarta-Sans.txt" className="rounded-lg border border-[#e5e6e1] bg-white px-3 py-1.5 hover:bg-[#fff9dd]">
            Plus Jakarta Sans OFL
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setLimit(50);
          }}
          placeholder="Search ID (e.g. DLT-032), title, or author"
          className="h-11 min-w-[220px] flex-1 rounded-xl border border-[#d5d6d0] bg-white px-3.5 text-sm"
        />
        <select
          value={provider}
          onChange={(e) => {
            setProvider(e.target.value);
            setLimit(50);
          }}
          aria-label="Filter by photo provider"
          className="h-11 rounded-xl border border-[#d5d6d0] bg-white px-3 text-sm font-bold"
        >
          {providers.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs font-semibold text-[#5c5f58]">
        Showing {Math.min(limit, filtered.length)} of {filtered.length} records
      </p>

      <div className="overflow-x-auto rounded-2xl border border-[#e5e6e1] bg-white">
        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
          <thead className="border-b border-[#e5e6e1] bg-[#fafaf7] uppercase tracking-wider text-[#5c5f58]">
            <tr>
              <th className="p-3">ID</th>
              <th className="p-3">Product &amp; path</th>
              <th className="p-3">Provider / Author</th>
              <th className="p-3">Links</th>
              <th className="p-3">Changes &amp; SHA-256</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#efefec]">
            {filtered.slice(0, limit).map((s) => (
              <tr key={s.id} id={s.id}>
                <td className="p-3 font-bold">
                  <Link href={`/product/${s.id}`} className="underline">
                    {s.id}
                  </Link>
                </td>
                <td className="p-3">
                  <span className="block font-extrabold">{s.title}</span>
                  <span className="font-mono text-[10.5px] text-[#666962]">
                    {s.image}
                  </span>
                </td>
                <td className="p-3">
                  <span className="block font-bold">{s.provider}</span>
                  <span className="text-[#5c5f58]">{s.author}</span>
                </td>
                <td className="p-3 space-x-2 whitespace-nowrap">
                  <a
                    href={s.source}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline"
                  >
                    Source
                  </a>
                  <a
                    href={s.providerTerms}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold underline"
                  >
                    Licence
                  </a>
                </td>
                <td className="p-3">
                  <span className="block text-[#5c5f58]">{s.changes}</span>
                  <span className="font-mono text-[10px] text-[#777a72]">
                    {s.sha256.slice(0, 16)}…
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filtered.length > limit && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setLimit((n) => n + 50)}
            className="min-h-[44px] rounded-xl bg-[#ffda24] px-6 text-sm font-extrabold"
          >
            Load 50 more credits
          </button>
        </div>
      )}
    </div>
  );
}
