"use client";

import { useEffect, useState } from "react";
import type { AssetClass, Quote } from "@/lib/types";
import { ASSET_CLASS_LABEL, ASSET_CLASS_ORDER } from "@/lib/types";
import AssetCard from "./AssetCard";

export const REFRESH_MS = Number(process.env.NEXT_PUBLIC_REFRESH_MS ?? 15_000);

interface Props {
  /** Called with a timestamp (ms) each time quotes are successfully refreshed. */
  onRefresh?: (at: number) => void;
}

export default function SummaryGrid({ onRefresh }: Props) {
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/quotes", { cache: "no-store" });
        const data = await res.json();
        if (active && Array.isArray(data.quotes)) {
          setQuotes(data.quotes);
          onRefresh?.(Date.now());
        }
      } catch {
        // keep previous quotes on transient errors
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && quotes.length === 0) {
    return <div className="text-zinc-500 text-sm">Cargando precios…</div>;
  }

  const grouped = new Map<AssetClass, Quote[]>();
  for (const q of quotes) {
    const list = grouped.get(q.assetClass) ?? [];
    list.push(q);
    grouped.set(q.assetClass, list);
  }

  return (
    <div className="flex flex-col gap-6">
      {ASSET_CLASS_ORDER.filter((c) => grouped.has(c)).map((assetClass) => (
        <section key={assetClass} className="flex flex-col gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
            {ASSET_CLASS_LABEL[assetClass]}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {grouped.get(assetClass)!.map((q) => (
              <AssetCard key={q.id} quote={q} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
