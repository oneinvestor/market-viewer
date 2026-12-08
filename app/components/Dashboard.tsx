"use client";

import { useEffect, useState } from "react";
import type { AssetClass } from "@/lib/types";
import { ASSET_CLASS_LABEL, ASSET_CLASS_ORDER } from "@/lib/types";
import SummaryGrid, { REFRESH_MS } from "./SummaryGrid";
import CandleChart from "./CandleChart";
import RefreshCountdown from "./RefreshCountdown";

interface AssetMeta {
  id: string;
  name: string;
  assetClass: AssetClass;
}

export default function Dashboard() {
  const [assets, setAssets] = useState<AssetMeta[]>([]);
  const [refreshedAt, setRefreshedAt] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/config", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setAssets(d.assets ?? []))
      .catch(() => setAssets([]));
  }, []);

  const grouped = new Map<AssetClass, AssetMeta[]>();
  for (const a of assets) {
    const list = grouped.get(a.assetClass) ?? [];
    list.push(a);
    grouped.set(a.assetClass, list);
  }

  return (
    <div className="w-full px-4 py-6 flex flex-col gap-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-50">Analista de Mercado</h1>
          <p className="text-sm text-zinc-500">
            Bonos, materias primas, cripto y acciones en un vistazo.
          </p>
        </div>
        <RefreshCountdown refreshedAt={refreshedAt} intervalMs={REFRESH_MS} />
      </header>

      <SummaryGrid onRefresh={setRefreshedAt} />

      <div className="flex flex-col gap-8">
        {ASSET_CLASS_ORDER.filter((c) => grouped.has(c)).map((assetClass) => (
          <section key={assetClass} className="flex flex-col gap-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-zinc-500">
              {ASSET_CLASS_LABEL[assetClass]}
            </h2>
            <div className="grid grid-cols-1 gap-4">
              {grouped.get(assetClass)!.map((a) => (
                <CandleChart
                  key={a.id}
                  id={a.id}
                  name={a.name}
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
