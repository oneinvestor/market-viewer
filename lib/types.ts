export type Interval = "1h" | "4h" | "1d" | "1w";

export type AssetClass = "crypto" | "bond_ar" | "commodity" | "stock";

export type ProviderId = "binance" | "yahoo" | "argbonds";

export interface AssetConfig {
  /** Internal, stable id used for CSV filenames and the UI (e.g. "BTC", "AO28"). */
  id: string;
  /** Symbol understood by the provider (e.g. "BTCUSDT", "GC=F"). */
  symbol: string;
  /** Human readable name shown in the UI. */
  name: string;
  assetClass: AssetClass;
  provider: ProviderId;
}

export interface Candle {
  /** Unix time in seconds (UTC), aligned to the start of the candle. */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface Quote {
  id: string;
  name: string;
  assetClass: AssetClass;
  price: number | null;
  /** Variation vs. the previous close, in percent. */
  changePct: number | null;
  change: number | null;
  /** Low / high over the last 24h (computed from stored candles). */
  low24h?: number | null;
  high24h?: number | null;
  currency?: string;
  error?: string;
}

export const INTERVAL_SECONDS: Record<Interval, number> = {
  "1h": 3600,
  "4h": 4 * 3600,
  "1d": 24 * 3600,
  "1w": 7 * 24 * 3600,
};

export const ASSET_CLASS_LABEL: Record<AssetClass, string> = {
  crypto: "Cripto",
  bond_ar: "Bonos ARG",
  commodity: "Materias primas",
  stock: "Acciones",
};

export const ASSET_CLASS_ORDER: AssetClass[] = [
  "crypto",
  "bond_ar",
  "stock",
  "commodity",
];
