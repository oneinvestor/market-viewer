import { DEFAULT_CANDLE_LIMIT, getAssetById } from "@/lib/config";
import { getCandles } from "@/lib/storage";
import type { Interval } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_INTERVALS: Interval[] = ["1h", "4h", "1d", "1w"];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get("symbol") ?? "";
  const interval = (searchParams.get("interval") ?? "1h") as Interval;
  const limit = Number(searchParams.get("limit") ?? DEFAULT_CANDLE_LIMIT);

  const asset = getAssetById(id);
  if (!asset) {
    return Response.json({ error: `Activo desconocido: ${id}` }, { status: 404 });
  }
  if (!VALID_INTERVALS.includes(interval)) {
    return Response.json(
      { error: `Intervalo inválido: ${interval}` },
      { status: 400 },
    );
  }

  try {
    const candles = await getCandles(asset, interval, limit);
    return Response.json({
      id: asset.id,
      name: asset.name,
      assetClass: asset.assetClass,
      interval,
      candles,
    });
  } catch (err) {
    return Response.json(
      { error: (err as Error).message, id: asset.id, candles: [] },
      { status: 502 },
    );
  }
}
