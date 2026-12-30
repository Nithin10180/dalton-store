"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";

type Group = { name: string; slug: string; count: number };
type Department = {
  key: string;
  display: string;
  slug: string;
  image?: string;
  groups: Group[];
};

function normal(value: string) {
  return value.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");
}

function CategoryCard({
  dept,
  groups,
  filtering,
}: {
  dept: Department;
  groups: Group[];
  filtering: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const items = dept.groups.reduce((sum, group) => sum + group.count, 0);
  const href = "/category/" + dept.slug;
  const all = expanded || filtering;

  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-[#e5e6e1] bg-white p-4 transition-shadow hover:shadow-sm">
      <Link
        href={href}
        prefetch={false}
        className="group flex min-h-16 items-center gap-3 rounded-xl"
      >
        {dept.image && (
          <img
            loading="lazy"
            src={dept.image}
            alt=""
            width="64"
            height="64"
            className="h-16 w-16 shrink-0 rounded-xl bg-[#f6f6f3] object-contain p-1 transition-transform group-hover:scale-105"
          />
        )}
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold leading-tight group-hover:underline">
            {dept.display}
          </h2>
          <p className="mt-1 text-xs text-[#5c5f58]">
            Shop all {items} products
          </p>
        </div>
        <ArrowRight aria-hidden="true" className="h-5 w-5 shrink-0" />
      </Link>
      <ul
        id={"groups-" + dept.slug}
        className="mb-2 mt-3 flex-1 divide-y divide-[#efefec] border-t border-[#efefec]"
      >
        {(all ? groups : groups.slice(0, 4)).map((group) => (
          <li key={group.slug}>
            <Link
              href={href + "/" + group.slug}
              prefetch={false}
              className="flex min-h-11 items-center justify-between gap-1 rounded-md px-1 text-sm font-semibold hover:bg-[#fff9dd] hover:underline"
            >
              <span>{group.name}</span>
              <span className="rounded-md bg-[#f6f6f3] px-2 py-1 text-xs text-[#5c5f58]">
                {group.count}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-1 flex flex-col gap-2">
        {!filtering && groups.length > 4 && (
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={"groups-" + dept.slug}
            onClick={() => setExpanded(!expanded)}
            className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-[#fff9dd] text-sm font-bold transition-colors hover:bg-[#ffda24]"
          >
            {expanded
              ? "Show fewer"
              : "Show all " + groups.length + " subcategories"}
            <ChevronDown className={"h-4 w-4" + (expanded ? " rotate-180" : "")} />
          </button>
        )}
        <Link
          href={href}
          prefetch={false}
          className="flex min-h-10 items-center justify-center gap-1 rounded-xl border border-[#e5e6e1] text-xs font-extrabold text-[#191a16] hover:border-[#191a16]"
        >
          Shop all {items} products <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </article>
  );
}

export function CategoryDirectory({
  departments,
}: {
  departments: Department[];
}) {
  const [query, setQuery] = useState("");
  const term = normal(query);
  const filtering = term.length > 0;

  const results = departments
    .map((dept) => {
      const matches = [dept.key, dept.display].some((name) =>
        normal(name).includes(term)
      );
      return {
        dept,
        groups: matches
          ? dept.groups
          : dept.groups.filter((group) => normal(group.name).includes(term)),
      };
    })
    .filter((result) => result.groups.length > 0);

  const total = departments
    .flatMap((d) => d.groups)
    .reduce((n, g) => n + g.count, 0);
  const count = results.reduce((n, result) => n + result.groups.length, 0);

  return (
    <div className="space-y-5 pb-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-[#ffda24] p-5 sm:p-7">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            All categories
          </h1>
          <Link
            href="/search"
            className="mt-1 inline-flex min-h-10 items-center gap-1 text-sm font-bold hover:underline"
          >
            Shop all {total.toLocaleString("en-IN")} products{" "}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        <div className="flex min-h-12 w-full items-center gap-2 rounded-xl bg-white px-3 focus-within:ring-2 focus-within:ring-black sm:max-w-md">
          <Search className="h-5 w-5 shrink-0" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a department or subcategory"
            aria-label="Search categories"
            className="h-12 min-w-0 flex-1 bg-transparent text-[13px] outline-none sm:text-sm"
          />
          {query && (
            <button
              type="button"
              className="grid h-11 w-11 place-items-center"
              onClick={() => setQuery("")}
              aria-label="Clear category search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p aria-live="polite" className="text-sm font-bold text-[#51534d]">
          {results.length}{" "}
          {results.length === 1 ? "department" : "departments"} · {count}{" "}
          {count === 1 ? "subcategory" : "subcategories"}
        </p>
        <div className="flex flex-wrap gap-1.5 text-xs font-bold">
          {["T-shirt", "Laptop", "Shoes", "Gaming"].map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => setQuery(sample)}
              className="rounded-lg border border-[#e5e6e1] bg-white px-2.5 py-1.5 hover:bg-[#fff9dd]"
            >
              {sample}
            </button>
          ))}
        </div>
      </div>

      {results.length ? (
        <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map(({ dept, groups }) => (
            <CategoryCard
              key={dept.slug}
              dept={dept}
              groups={groups}
              filtering={filtering}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-4 rounded-2xl bg-[#f6f6f3] p-6 text-center">
          <p className="text-sm font-semibold">
            No matching categories for “{query}”. Try a product search or clear
            the filter.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href={"/search?q=" + encodeURIComponent(query.trim())}
              className="rounded-xl bg-[#ffda24] px-4 py-3 text-sm font-extrabold"
            >
              Search products
            </Link>
            <button
              type="button"
              className="rounded-xl border border-[#e5e6e1] bg-white px-4 py-3 text-sm font-bold"
              onClick={() => setQuery("")}
            >
              Clear filter
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
