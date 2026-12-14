import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  invalidRequest,
  symbolParamsSchema,
  upstreamError,
} from "@/lib/server/api";
import {
  fetchStockQuoteWithCache,
  fetchStockCandlesWithCache,
} from "@/lib/server/stock-data";

const StockQuery = z.object({
  range: z.enum(["1d", "5d", "1mo", "3mo"]).default("1mo"),
  interval: z
    .enum([
      "1m",
      "2m",
      "5m",
      "15m",
      "30m",
      "60m",
      "90m",
      "1h",
      "1d",
      "5d",
      "1wk",
      "3mo",
    ])
    .default("1d"),
});

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const parsedParams = symbolParamsSchema.safeParse(await params);

  if (!parsedParams.success) {
    return invalidRequest("Invalid stock symbol.");
  }

  const url = new URL(req.url);
  const parsedQuery = StockQuery.safeParse({
    range: url.searchParams.get("range") ?? undefined,
    interval: url.searchParams.get("interval") ?? undefined,
  });

  if (!parsedQuery.success) {
    return invalidRequest("Invalid chart range or interval.");
  }

  const { symbol } = parsedParams.data;
  const { range, interval } = parsedQuery.data;

  try {
    const [quote, candles] = await Promise.all([
      fetchStockQuoteWithCache(symbol),
      fetchStockCandlesWithCache(symbol, range, interval),
    ]);

    return NextResponse.json({
      symbol,
      quote,
      candles,
      query: { range, interval },
    });
  } catch (error: unknown) {
    console.error("GET /api/stocks/[symbol] error", error);
    return upstreamError("Unable to fetch stock data right now.");
  }
}
