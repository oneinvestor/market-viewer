import type { ProviderId } from "../types";
import { binanceProvider } from "./binance";
import { argBondsProvider } from "./data912";
import { yahooProvider } from "./yahoo";
import type { DataProvider } from "./types";

const PROVIDERS: Record<ProviderId, DataProvider> = {
  binance: binanceProvider,
  yahoo: yahooProvider,
  argbonds: argBondsProvider,
};

export function getProvider(id: ProviderId): DataProvider {
  return PROVIDERS[id];
}

export type { DataProvider } from "./types";
