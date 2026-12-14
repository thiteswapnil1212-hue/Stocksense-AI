import { NextResponse } from "next/server";
import { upstreamError } from "@/lib/server/api";
import { fetchTrendingSymbolsWithCache } from "@/lib/server/stock-data";

export async function GET() {
  try {
    const trending = await fetchTrendingSymbolsWithCache();
    return NextResponse.json({ trending });
  } catch (error: unknown) {
    console.error("GET /api/trending error", error);
    return upstreamError("Unable to fetch trending symbols right now.");
  }
}
