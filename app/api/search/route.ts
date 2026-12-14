import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  invalidRequest,
  searchQuerySchema,
  upstreamError,
} from "@/lib/server/api";
import { fetchSearchSuggestionsWithCache } from "@/lib/server/stock-data";

const SearchQuery = z.object({ q: searchQuerySchema });

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const query = SearchQuery.safeParse({
    q: url.searchParams.get("q") ?? "",
  });

  if (!query.success) {
    return invalidRequest("Enter a search query of 80 characters or fewer.");
  }

  try {
    const suggestions = await fetchSearchSuggestionsWithCache(query.data.q);
    return NextResponse.json({ suggestions });
  } catch (error: unknown) {
    console.error("GET /api/search error", error);
    return upstreamError("Unable to fetch search results right now.");
  }
}
