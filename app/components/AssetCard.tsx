"use client";

import type { Quote } from "@/lib/types";
import { formatPct, formatPrice } from "./format";

export default function AssetCard({ quote }: { quote: Quote }) {
  const { price, changePct, error, low24h, high24h } = quote;
  const hasRange = low24h != null || high24h != null;
  const up = (changePct ?? 0) >= 0;
  const color = error
    ? "text-zinc-500"
    : changePct == null
      ? "text-zinc-400"
      : up
        ? "text-emerald-400"
        : "text-red-400";

  return (
    <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-medium text-zinc-300 truncate">
          {quote.name}
        </span>
        <span className="text-[10px] uppercase tracking-wide text-zinc-600">
          {quote.id}
        </span>
      </div>
      <div className="text-xl font-semibold text-zinc-50 tabular-nums">
        {formatPrice(price, quote.currency)}
      </div>
      <div className={`text-sm font-medium tabular-nums ${color}`}>
        {error ? "sin datos" : formatPct(changePct)}
      </div>
      {hasRange && !error && (
        <div className="mt-1 flex items-center justify-between border-t border-zinc-800/60 pt-1 text-[11px] text-zinc-600 tabular-nums">
          <span>
            mín 24h <span className="text-zinc-400">{formatPrice(low24h)}</span>
          </span>
          <span>
            máx 24h <span className="text-zinc-400">{formatPrice(high24h)}</span>
          </span>
        </div>
      )}
    </div>
  );
}
