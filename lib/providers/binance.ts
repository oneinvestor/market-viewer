import type { AssetConfig, Candle, Interval, Quote } from "../types";
import { fetchJson, type DataProvider } from "./types";

// Binance geo-blocks requests from US IPs (HTTP 451), which breaks crypto on
// US-based hosts like Vercel's iad1 region. The public market-data host
// `data-api.binance.vision` mirrors the same `/api/v3/*` endpoints without the
// geo restriction and needs no API key. Override via BINANCE_BASE if needed.
const BASE = process.env.BINANCE_BASE ?? "https://data-api.binance.vision";

// Binance supports all our intervals natively.
const INTERVAL_MAP: Record<Interval, string> = {
  "1h": "1h",
  "4h": "4h",
  "1d": "1d",
  "1w": "1w",
};

type Kline = [
  number, // open time (ms)
  string, // open
  string, // high
  string, // low
  string, // close
  string, // volume
  ...unknown[],
];

export const binanceProvider: DataProvider = {
  id: "binance",
  nativeIntervals: ["1h", "4h", "1d", "1w"],
  supportsHistory: true,

  async getQuote(asset: AssetConfig): Promise<Quote> {
    try {
      const data = (await fetchJson(
        `${BASE}/api/v3/ticker/24hr?symbol=${encodeURIComponent(asset.symbol)}`,
      )) as { lastPrice: string; priceChangePercent: string; priceChange: string };
      const price = Number(data.lastPrice);
      return {
        id: asset.id,
        name: asset.name,
        assetClass: asset.assetClass,
        price,
        changePct: Number(data.priceChangePercent),
        change: Number(data.priceChange),
        currency: "USD",
      };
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

  async getCandles(
    asset: AssetConfig,
    interval: Interval,
    sinceSec?: number,
  ): Promise<Candle[]> {
    const params = new URLSearchParams({
      symbol: asset.symbol,
      interval: INTERVAL_MAP[interval],
      limit: "1000",
    });
    if (sinceSec) params.set("startTime", String(sinceSec * 1000));
    const data = (await fetchJson(
      `${BASE}/api/v3/klines?${params.toString()}`,
    )) as Kline[];
    return data.map((k) => ({
      time: Math.floor(k[0] / 1000),
      open: Number(k[1]),
      high: Number(k[2]),
      low: Number(k[3]),
      close: Number(k[4]),
      volume: Number(k[5]),
    }));
  },
};
