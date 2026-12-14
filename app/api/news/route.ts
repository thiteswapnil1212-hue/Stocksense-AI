import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  invalidRequest,
  searchQuerySchema,
  upstreamError,
} from "@/lib/server/api";
import { fetchStockNewsWithCache } from "@/lib/server/stock-data";

const NewsQuery = z.object({
  q: searchQuerySchema.optional().default("stock market"),
});

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const query = NewsQuery.safeParse({
    q: url.searchParams.get("q") ?? undefined,
  });

  if (!query.success) {
    return invalidRequest("Enter a news query of 80 characters or fewer.");
  }

  try {
    const news = await fetchStockNewsWithCache(query.data.q);
    return NextResponse.json({ news });
  } catch (error: unknown) {
    console.error("GET /api/news error", error);
    return upstreamError("Unable to fetch news right now.");
  }
}
