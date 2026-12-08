import type { AssetConfig, Candle, Interval } from "./types";
import { INTERVAL_SECONDS } from "./types";
import { SYNC_THROTTLE_MS } from "./config";
import { getProvider } from "./providers";
import { lastCandleTime, readCandles, upsertCandles, upsertTick } from "./store";
import { resample } from "./resample";

const lastSyncAt = new Map<string, number>();
const inFlight = new Map<string, Promise<void>>();

const INTERVAL_ORDER: Interval[] = ["1h", "4h", "1d", "1w"];

/**
 * Which stored interval backs a requested interval:
 * - native interval -> itself
 * - 4h on a provider that stores 1h -> derived from 1h
 * - otherwise (e.g. intraday requested for bonds that only have daily) ->
 *   the finest interval the provider actually stores.
 */
function baseInterval(asset: AssetConfig, interval: Interval): Interval {
  const provider = getProvider(asset.provider);
  if (provider.nativeIntervals.includes(interval)) return interval;
  if (interval === "4h" && provider.nativeIntervals.includes("1h")) return "1h";
  for (const i of INTERVAL_ORDER) {
    if (provider.nativeIntervals.includes(i)) return i;
  }
  return interval;
}

async function doSync(asset: AssetConfig, base: Interval): Promise<void> {
  const provider = getProvider(asset.provider);

  if (provider.supportsHistory && provider.getCandles) {
    const since = (await lastCandleTime(asset.id, base)) ?? undefined;
    const candles = await provider.getCandles(asset, base, since);
    await upsertCandles(asset.id, base, candles);
    return;
  }

  // Quote-only provider: grow candle history from the live price tick.
  const quote = await provider.getQuote(asset);
  if (quote.price != null) {
    const sec = INTERVAL_SECONDS[base];
    const now = Math.floor(Date.now() / 1000);
    const bucket = now - (now % sec);
    await upsertTick(asset.id, base, bucket, quote.price);
  }
}

/** Sync an asset's base interval, respecting the throttle and de-duping concurrent calls. */
async function syncIfStale(asset: AssetConfig, base: Interval): Promise<void> {
  const key = `${asset.id}:${base}`;
  const hasData = (await lastCandleTime(asset.id, base)) != null;
  const fresh = Date.now() - (lastSyncAt.get(key) ?? 0) < SYNC_THROTTLE_MS;
  if (hasData && fresh) return;

  const running = inFlight.get(key);
  if (running) {
    await running;
    return;
  }

  const p = doSync(asset, base)
    .catch((err) => {
      console.error(`[sync] ${key}:`, (err as Error).message);
    })
    .finally(() => {
      lastSyncAt.set(key, Date.now());
      inFlight.delete(key);
    });
  inFlight.set(key, p);
  await p;
}

/**
 * Return up to `limit` candles for an asset+interval, syncing first if the
 * in-memory store is empty or stale.
 */
export async function getCandles(
  asset: AssetConfig,
  interval: Interval,
  limit: number,
): Promise<Candle[]> {
  const base = baseInterval(asset, interval);
  await syncIfStale(asset, base);

  const needsResample = interval === "4h" && base === "1h";
  const readLimit = needsResample ? limit * 4 + 10 : limit;
  let candles = await readCandles(asset.id, base, readLimit);
  if (needsResample) candles = resample(candles, "4h");
  return candles.slice(-limit);
}

/**
 * Low / high over the last 24 hours, computed from the finest stored interval
 * (hourly for crypto/stocks/commodities, daily for bonds). Falls back to the
 * last candle's range when no candle falls inside the 24h window (e.g. a bond
 * over the weekend).
 */
export async function get24hRange(
  asset: AssetConfig,
): Promise<{ low: number | null; high: number | null }> {
  const provider = getProvider(asset.provider);
  const base =
    INTERVAL_ORDER.find((i) => provider.nativeIntervals.includes(i)) ?? "1d";
  await syncIfStale(asset, base);

  const candles = await readCandles(asset.id, base, 48);
  if (candles.length === 0) return { low: null, high: null };

  const cutoff = Math.floor(Date.now() / 1000) - 24 * 3600;
  let recent = candles.filter((c) => c.time >= cutoff);
  if (recent.length === 0) recent = candles.slice(-1);

  let low = Infinity;
  let high = -Infinity;
  for (const c of recent) {
    if (c.low < low) low = c.low;
    if (c.high > high) high = c.high;
  }
  return {
    low: Number.isFinite(low) ? low : null,
    high: Number.isFinite(high) ? high : null,
  };
}
