import { getAssets } from "@/lib/config";

export const dynamic = "force-dynamic";

export async function GET() {
  const assets = getAssets().map((a) => ({
    id: a.id,
    name: a.name,
    assetClass: a.assetClass,
  }));
  return Response.json({ assets });
}
