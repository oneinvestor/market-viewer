import type { AssetConfig, Candle, Interval, Quote } from "../types";
import { fetchJson, type DataProvider } from "./types";

// Live USD (MEP) snapshot of BYMA Argentine sovereign bonds. Prices use the
// "D" ticker (e.g. GD35D), quoted in US dollars.
const LIVE_URL = "https://data912.com/live/arg_bonds";
// Free TradingView-UDF historical OHLC feed (daily / weekly), also in USD via
// the "D" ticker.
const HIST_URL = "https://analisistecnico.com.ar/services/datafeed/history";

interface Data912Row {
  symbol?: string;
  ticker?: string;
  c?: number;
  pct_change?: number;
  [k: string]: unknown;
}

let snapshot: { at: number; rows: Data912Row[] } | null = null;
const SNAPSHOT_TTL_MS = 10_000;

async function getSnapshot(): Promise<Data912Row[]> {
  if (snapshot && Date.now() - snapshot.at < SNAPSHOT_TTL_MS) return snapshot.rows;
  const rows = (await fetchJson(LIVE_URL)) as Data912Row[];
  snapshot = { at: Date.now(), rows: Array.isArray(rows) ? rows : [] };
  return snapshot.rows;
}

function rowFor(rows: Data912Row[], symbol: string): Data912Row | undefined {
  const s = symbol.toUpperCase();
  return rows.find(
    (r) => (r.symbol ?? r.ticker ?? "").toString().toUpperCase() === s,
  );
}

function toQuote(asset: AssetConfig, row: Data912Row | undefined): Quote {
  if (!row || row.c == null) {
    return {
      id: asset.id,
      name: asset.name,
      assetClass: asset.assetClass,
      price: null,
      changePct: null,
      change: null,
      error: row ? "sin precio" : "símbolo no encontrado",
    };
  }
  const price = Number(row.c);
  const changePct = row.pct_change != null ? Number(row.pct_change) : null;
  const change =
    changePct != null ? (price * changePct) / (100 + changePct) : null;
  return {
    id: asset.id,
    name: asset.name,
    assetClass: asset.assetClass,
    price,
    changePct,
    change,
    currency: "USD",
  };
}

interface UdfHistory {
  s: string;
  t?: number[];
  o?: number[];
  h?: number[];
  l?: number[];
  c?: number[];
  v?: number[];
}

export const argBondsProvider: DataProvider = {
  id: "argbonds",
  // Bonds only trade in daily sessions; 1h/4h fall back to daily upstream.
  nativeIntervals: ["1d", "1w"],
  supportsHistory: true,

  async getQuote(asset: AssetConfig): Promise<Quote> {
    try {
      const rows = await getSnapshot();
      return toQuote(asset, rowFor(rows, asset.symbol));
    } catch (err) {
      return {
        id: asset.id,
        name: asset.name,
        assetClass: asset.assetClass,
        price: null,
        changePct: null,
        change: null,
        error: (err as Error).message,
      };
    }
  },

  async getQuotes(assets: AssetConfig[]): Promise<Quote[]> {
    try {
      const rows = await getSnapshot();
      return assets.map((a) => toQuote(a, rowFor(rows, a.symbol)));
    } catch (err) {
      return assets.map((a) => ({
        id: a.id,
        name: a.name,
        assetClass: a.assetClass,
        price: null,
        changePct: null,
        change: null,
        error: (err as Error).message,
      }));
    }
  },

  async getCandles(
    asset: AssetConfig,
    interval: Interval,
    sinceSec?: number,
  ): Promise<Candle[]> {
    const resolution = interval === "1w" ? "W" : "D";
    const now = Math.floor(Date.now() / 1000);
    const from = sinceSec ?? now - 5 * 365 * 24 * 3600; // up to 5y backfill
    const to = now + 24 * 3600;
    const url = `${HIST_URL}?symbol=${encodeURIComponent(asset.symbol)}&resolution=${resolution}&from=${from}&to=${to}`;
    const data = (await fetchJson(url)) as UdfHistory;
    if (data.s !== "ok" || !data.t) return [];

    const candles: Candle[] = [];
    for (let i = 0; i < data.t.length; i++) {
      const o = data.o?.[i];
      const h = data.h?.[i];
      const l = data.l?.[i];
      const c = data.c?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        time: data.t[i],
        open: o,
        high: h,
        low: l,
        close: c,
        volume: data.v?.[i] ?? 0,
      });
    }
    return candles;
  },
};
