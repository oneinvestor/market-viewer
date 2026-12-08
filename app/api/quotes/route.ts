import { getAssets } from "@/lib/config";
import { getQuotes } from "@/lib/quotes";

export const dynamic = "force-dynamic";

export async function GET() {
  const quotes = await getQuotes(getAssets());
  return Response.json({ quotes, at: Date.now() });
}
