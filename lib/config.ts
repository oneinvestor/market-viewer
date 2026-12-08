import type { AssetClass, AssetConfig, ProviderId } from "./types";

/**
 * Catalog of known assets. The environment variables select which ids are
 * enabled; the catalog maps each id to its provider symbol, display name and
 * data provider. Ids not present here fall back to sensible per-class defaults.
 */
interface CatalogEntry {
  name: string;
  symbol: string;
  provider: ProviderId;
}

const CATALOG: Record<string, CatalogEntry> = {
  // ---- Crypto (Binance) ----
  BTC: { name: "Bitcoin", symbol: "BTCUSDT", provider: "binance" },
  ETH: { name: "Ethereum", symbol: "ETHUSDT", provider: "binance" },
  SOL: { name: "Solana", symbol: "SOLUSDT", provider: "binance" },

  // ---- Argentine sovereign bonds in USD (MEP "D" ticker) ----
  // Live price from data912, historical OHLC from analisistecnico.
  AO28: { name: "Bonar 2028 (AO28)", symbol: "AO28D", provider: "argbonds" },
  AO29: { name: "Bonar 2029 (AO29)", symbol: "AO29D", provider: "argbonds" },
  GD35: { name: "Global 2035 (GD35)", symbol: "GD35D", provider: "argbonds" },
  GD38: { name: "Global 2038 (GD38)", symbol: "GD38D", provider: "argbonds" },
  GD41: { name: "Global 2041 (GD41)", symbol: "GD41D", provider: "argbonds" },

  // ---- Commodities (Yahoo Finance futures) ----
  GOLD: { name: "Oro", symbol: "GC=F", provider: "yahoo" },
  SILVER: { name: "Plata", symbol: "SI=F", provider: "yahoo" },
  COPPER: { name: "Cobre", symbol: "HG=F", provider: "yahoo" },
  WTI: { name: "Petróleo WTI", symbol: "CL=F", provider: "yahoo" },
  SOY: { name: "Soja", symbol: "ZS=F", provider: "yahoo" },
  WHEAT: { name: "Trigo", symbol: "ZW=F", provider: "yahoo" },

  // ---- US stocks (Yahoo Finance) ----
  NVDA: { name: "NVIDIA", symbol: "NVDA", provider: "yahoo" },
  GOOGL: { name: "Google", symbol: "GOOGL", provider: "yahoo" },
  META: { name: "Meta (Facebook)", symbol: "META", provider: "yahoo" },
  MSFT: { name: "Microsoft", symbol: "MSFT", provider: "yahoo" },
  AMD: { name: "AMD", symbol: "AMD", provider: "yahoo" },
};

const DEFAULTS: Record<AssetClass, string> = {
  crypto: "BTC,ETH,SOL",
  bond_ar: "AO28,AO29,GD35,GD38,GD41",
  commodity: "GOLD,SILVER,COPPER,WTI,SOY,WHEAT",
  stock: "NVDA,GOOGL,META,MSFT,AMD",
};

const ENV_KEY: Record<AssetClass, string> = {
  crypto: "ASSETS_CRYPTO",
  bond_ar: "ASSETS_BONDS_AR",
  commodity: "ASSETS_COMMODITIES",
  stock: "ASSETS_STOCKS",
};

function inferEntry(id: string, assetClass: AssetClass): CatalogEntry {
  if (CATALOG[id]) return CATALOG[id];
  switch (assetClass) {
    case "crypto":
      return { name: id, symbol: `${id}USDT`, provider: "binance" };
    case "bond_ar":
      // Default to the USD (MEP) "D" ticker unless one was given explicitly.
      return {
        name: id,
        symbol: id.endsWith("D") ? id : `${id}D`,
        provider: "argbonds",
      };
    default:
      // commodities and stocks both live on Yahoo with their raw symbol
      return { name: id, symbol: id, provider: "yahoo" };
  }
}

function parseList(raw: string | undefined, fallback: string): string[] {
  const value = (raw ?? fallback).trim() || fallback;
  return value
    .split(",")
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
}

let cached: AssetConfig[] | null = null;

/** Build the list of enabled assets from the environment (memoized). */
export function getAssets(): AssetConfig[] {
  if (cached) return cached;
  const assets: AssetConfig[] = [];
  const classes: AssetClass[] = ["bond_ar", "commodity", "crypto", "stock"];
  for (const assetClass of classes) {
    const ids = parseList(process.env[ENV_KEY[assetClass]], DEFAULTS[assetClass]);
    for (const id of ids) {
      const entry = inferEntry(id, assetClass);
      assets.push({
        id,
        symbol: entry.symbol,
        name: entry.name,
        assetClass,
        provider: entry.provider,
      });
    }
  }
  cached = assets;
  return assets;
}

export function getAssetById(id: string): AssetConfig | undefined {
  return getAssets().find((a) => a.id === id.toUpperCase());
}

/** How often the server is allowed to hit the upstream APIs per asset+interval. */
export const SYNC_THROTTLE_MS = Number(process.env.SYNC_THROTTLE_MS ?? 15_000);

/** Default number of candles served to the client. */
export const DEFAULT_CANDLE_LIMIT = Number(
  process.env.DEFAULT_CANDLE_LIMIT ?? 1500,
);
