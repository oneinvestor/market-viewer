import type { AssetConfig, Candle, Interval, Quote } from "../types";
import { fetchJson, type DataProvider } from "./types";

const BASE = "https://query1.finance.yahoo.com/v8/finance/chart";

// Yahoo has no native 4h; it is derived from 1h in the storage layer.
const RANGE_MAP: Record<"1h" | "1d" | "1w", { interval: string; range: string }> = {
  "1h": { interval: "60m", range: "730d" },
  "1d": { interval: "1d", range: "5y" },
  "1w": { interval: "1wk", range: "10y" },
};

interface YahooChart {
  chart: {
    result?: Array<{
      meta: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        currency?: string;
      };
      timestamp?: number[];
      indicators: {
        quote: Array<{
          open?: (number | null)[];
          high?: (number | null)[];
          low?: (number | null)[];
          close?: (number | null)[];
          volume?: (number | null)[];
        }>;
      };
    }>;
    error?: { description?: string } | null;
  };
}

async function fetchChart(symbol: string, interval: string, range: string) {
  const url = `${BASE}/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includePrePost=false`;
  const data = (await fetchJson(url)) as YahooChart;
  if (data.chart.error) {
    throw new Error(data.chart.error.description ?? "Yahoo error");
  }
  const result = data.chart.result?.[0];
  if (!result) throw new Error("Yahoo: empty result");
  return result;
}

export const yahooProvider: DataProvider = {
  id: "yahoo",
  nativeIntervals: ["1h", "1d", "1w"],
  supportsHistory: true,

  async getQuote(asset: AssetConfig): Promise<Quote> {
    try {
      // 1mo of daily candles guarantees >= 2 closes even across holidays.
      const result = await fetchChart(asset.symbol, "1d", "1mo");
      const closes = (result.indicators.quote[0]?.close ?? []).filter(
        (v): v is number => v != null,
      );
      const lastClose = closes.length ? closes[closes.length - 1] : null;
      const price = result.meta.regularMarketPrice ?? lastClose;

      // Variation vs. the previous close: the daily candle immediately before
      // the latest one. This matches the move shown on the chart and avoids
      // Yahoo's `chartPreviousClose`, which is the close before the *whole*
      // requested window (giving a misleading multi-day %).
      const prev =
        closes.length >= 2
          ? closes[closes.length - 2]
          : (result.meta.chartPreviousClose ?? null);

      const change = price != null && prev != null ? price - prev : null;
      const changePct =
        price != null && prev != null && prev !== 0
          ? ((price - prev) / prev) * 100
          : null;
      return {
        id: asset.id,
        name: asset.name,
        assetClass: asset.assetClass,
        price,
        change,
        changePct,
        currency: result.meta.currency ?? "USD",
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

  async getCandles(asset: AssetConfig, interval: Interval): Promise<Candle[]> {
    const key = (interval === "4h" ? "1h" : interval) as "1h" | "1d" | "1w";
    const { interval: yInt, range } = RANGE_MAP[key];
    const result = await fetchChart(asset.symbol, yInt, range);
    const ts = result.timestamp ?? [];
    const q = result.indicators.quote[0] ?? {};
    const candles: Candle[] = [];
    for (let i = 0; i < ts.length; i++) {
      const o = q.open?.[i];
      const h = q.high?.[i];
      const l = q.low?.[i];
      const c = q.close?.[i];
      if (o == null || h == null || l == null || c == null) continue;
      candles.push({
        time: ts[i],
        open: o,
        high: h,
        low: l,
        close: c,
        volume: q.volume?.[i] ?? 0,
      });
    }
    return candles;
  },
};
