import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  getClientIp,
  invalidRequest,
  symbolParamsSchema,
  upstreamError,
} from "@/lib/server/api";
import { analyzeStock } from "@/lib/server/openai";
import { consumeRateLimit } from "@/lib/server/redis";
import {
  fetchStockQuoteWithCache,
  fetchStockCandlesWithCache,
} from "@/lib/server/stock-data";

const AnalysisBody = z
  .object({
    focus: z.string().trim().min(1).max(300).optional(),
    horizon: z
      .enum(["1 week", "1 month", "3 months", "6 months", "1 year"])
      .default("3 months"),
  })
  .strict();

const ANALYSIS_LIMIT = 5;
const ANALYSIS_WINDOW_SECONDS = 10 * 60;

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ symbol: string }> }
) {
  const parsedParams = symbolParamsSchema.safeParse(await params);

  if (!parsedParams.success) {
    return invalidRequest("Invalid stock symbol.");
  }

  const contentLength = Number(req.headers.get("content-length") ?? 0);

  if (contentLength > 4096) {
    return NextResponse.json(
      { error: "Request body is too large." },
      { status: 413 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsedBody = AnalysisBody.safeParse(body ?? {});

  if (!parsedBody.success) {
    return invalidRequest(
      "Focus must be 300 characters or fewer and horizon must be a supported value."
    );
  }

  if (process.env.ENABLE_AI_ANALYSIS !== "true") {
    return NextResponse.json(
      { error: "AI analysis is not enabled." },
      { status: 503 }
    );
  }

  const clientIp = getClientIp(req);
  const rateLimit = await consumeRateLimit(
    `rate-limit:analysis:${clientIp}`,
    ANALYSIS_LIMIT,
    ANALYSIS_WINDOW_SECONDS
  );

  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "Too many analysis requests. Please try again later." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
          "X-RateLimit-Remaining": "0",
        },
      }
    );
  }

  const { symbol } = parsedParams.data;
  const { focus, horizon } = parsedBody.data;

  try {
    const [quote, candles] = await Promise.all([
      fetchStockQuoteWithCache(symbol),
      fetchStockCandlesWithCache(symbol),
    ]);

    const analysis = await analyzeStock(
      symbol,
      quote,
      candles,
      focus,
      horizon
    );

    return NextResponse.json(
      {
        symbol,
        analysis,
        horizon,
        focus: focus ?? null,
        generatedAt: new Date().toISOString(),
        disclaimer:
          "Educational information only, not personalized financial advice.",
      },
      {
        headers: {
          "X-RateLimit-Remaining": String(rateLimit.remaining),
        },
      }
    );
  } catch (error: unknown) {
    console.error("POST /api/analysis/[symbol] error", error);
    return upstreamError("Unable to generate stock analysis right now.");
  }
}
