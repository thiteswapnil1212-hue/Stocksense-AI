import { NextResponse } from "next/server";
import {
  invalidRequest,
  symbolParamsSchema,
  upstreamError,
} from "@/lib/server/api";
import { fetchStockNewsBySymbolWithCache } from "@/lib/server/stock-data";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const parsedParams = symbolParamsSchema.safeParse(await params);

  if (!parsedParams.success) {
    return invalidRequest("Invalid stock symbol.");
  }

  try {
    const news = await fetchStockNewsBySymbolWithCache(
      parsedParams.data.symbol
    );
    return NextResponse.json({ news });
  } catch (error: unknown) {
    console.error("GET /api/stocks/[symbol]/news error", error);
    return upstreamError("Unable to fetch news right now.");
  }
}
