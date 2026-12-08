import type { Candle, Interval } from "./types";
import { INTERVAL_SECONDS } from "./types";

/**
 * Aggregate finer candles into a coarser interval, aligning buckets to UTC
 * boundaries (e.g. 1h -> 4h at 00:00, 04:00, ...). Input must be sorted
 * ascending by time.
 */
export function resample(candles: Candle[], target: Interval): Candle[] {
  const bucketSize = INTERVAL_SECONDS[target];
  const out: Candle[] = [];
  let current: Candle | null = null;

  for (const c of candles) {
    const bucket = c.time - (c.time % bucketSize);
    if (!current || current.time !== bucket) {
      if (current) out.push(current);
      current = {
        time: bucket,
        open: c.open,
        high: c.high,
        low: c.low,
        close: c.close,
        volume: c.volume,
      };
    } else {
      current.high = Math.max(current.high, c.high);
      current.low = Math.min(current.low, c.low);
      current.close = c.close;
      current.volume += c.volume;
    }
  }
  if (current) out.push(current);
  return out;
}
