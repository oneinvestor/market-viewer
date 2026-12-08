import type { Candle, Interval } from "./types";

/**
 * In-memory candle store. Behaves like the former CSV layer (same API) but
 * lives in the server process RAM instead of on disk. The data is the source
 * of truth only while the process is alive; on restart it is re-backfilled
 * from the providers.
 *
 * Structure: `${assetId}_${interval}` -> Map<time, Candle> (keyed by candle
 * time, which gives free de-dupe and overwrite of the still-forming candle).
 */
const store = new Map<string, Map<number, Candle>>();

function key(assetId: string, interval: Interval): string {
  return `${assetId}_${interval}`;
}

function getBucket(assetId: string, interval: Interval): Map<number, Candle> {
  const k = key(assetId, interval);
  let m = store.get(k);
  if (!m) {
    m = new Map<number, Candle>();
    store.set(k, m);
  }
  return m;
}

/** Last `limit` candles (sorted ascending by time). */
export async function readCandles(
  assetId: string,
  interval: Interval,
  limit?: number,
): Promise<Candle[]> {
  const m = store.get(key(assetId, interval));
  if (!m || m.size === 0) return [];
  const all = [...m.values()].sort((a, b) => a.time - b.time);
  return limit && limit < all.length ? all.slice(-limit) : all;
}

/** Timestamp of the most recent stored candle, or null if empty. */
export async function lastCandleTime(
  assetId: string,
  interval: Interval,
): Promise<number | null> {
  const m = store.get(key(assetId, interval));
  if (!m || m.size === 0) return null;
  let max = -Infinity;
  for (const t of m.keys()) if (t > max) max = t;
  return max === -Infinity ? null : max;
}

/**
 * Merge new candles into the store, keyed by time (overwrites the forming
 * candle, de-dupes duplicates).
 */
export async function upsertCandles(
  assetId: string,
  interval: Interval,
  incoming: Candle[],
): Promise<void> {
  if (incoming.length === 0) return;
  const m = getBucket(assetId, interval);
  for (const c of incoming) m.set(c.time, c);
}

/**
 * Update (or create) the candle bucket a tick falls into, from a single live
 * price. Kept for providers that only expose quotes (not used while every
 * provider can backfill history).
 */
export async function upsertTick(
  assetId: string,
  interval: Interval,
  bucketTime: number,
  price: number,
  volume = 0,
): Promise<void> {
  const m = getBucket(assetId, interval);
  const existing = m.get(bucketTime);
  if (existing) {
    existing.high = Math.max(existing.high, price);
    existing.low = Math.min(existing.low, price);
    existing.close = price;
    existing.volume += volume;
  } else {
    m.set(bucketTime, {
      time: bucketTime,
      open: price,
      high: price,
      low: price,
      close: price,
      volume,
    });
  }
}
