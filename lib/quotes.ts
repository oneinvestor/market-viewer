import type { AssetConfig, ProviderId, Quote } from "./types";
import { getProvider } from "./providers";
import { get24hRange } from "./storage";

/** Fetch live quotes for all assets, batching per provider where possible. */
export async function getQuotes(assets: AssetConfig[]): Promise<Quote[]> {
  const byProvider = new Map<ProviderId, AssetConfig[]>();
  for (const a of assets) {
    const list = byProvider.get(a.provider) ?? [];
    list.push(a);
    byProvider.set(a.provider, list);
  }

  const results: Quote[] = [];
  await Promise.all(
    [...byProvider.entries()].map(async ([providerId, list]) => {
      const provider = getProvider(providerId);
      if (provider.getQuotes) {
        results.push(...(await provider.getQuotes(list)));
      } else {
        const quotes = await Promise.all(list.map((a) => provider.getQuote(a)));
        results.push(...quotes);
      }
    }),
  );

  // Enrich each quote with its 24h low/high from the stored candles.
  const byId = new Map(assets.map((a) => [a.id, a]));
  const enriched = await Promise.all(
    results.map(async (q) => {
      const asset = byId.get(q.id);
      if (!asset) return q;
      try {
        const { low, high } = await get24hRange(asset);
        return { ...q, low24h: low, high24h: high };
      } catch {
        return q;
      }
    }),
  );

  // Preserve the original asset order.
  const order = new Map(assets.map((a, i) => [a.id, i]));
  enriched.sort((x, y) => (order.get(x.id) ?? 0) - (order.get(y.id) ?? 0));
  return enriched;
}
