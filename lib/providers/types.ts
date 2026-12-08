import type { AssetConfig, Candle, Interval, ProviderId, Quote } from "../types";

export interface DataProvider {
  id: ProviderId;
  /** Intervals fetched & stored natively by this provider. */
  nativeIntervals: Interval[];
  /** True when the provider can backfill historical candles. */
  supportsHistory: boolean;

  /** Current price + variation for a single asset. */
  getQuote(asset: AssetConfig): Promise<Quote>;

  /** Optional batch quote fetch (e.g. data912 returns every bond at once). */
  getQuotes?(assets: AssetConfig[]): Promise<Quote[]>;

  /**
   * Historical candles for an interval. When `sinceSec` is provided only newer
   * candles are needed (incremental sync); otherwise do a full backfill.
   * Only defined when `supportsHistory` is true.
   */
  getCandles?(
    asset: AssetConfig,
    interval: Interval,
    sinceSec?: number,
  ): Promise<Candle[]>;
}

export async function fetchJson(url: string, init?: RequestInit): Promise<unknown> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36",
      Accept: "application/json,text/plain,*/*",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}
