import { NextResponse } from "next/server";
import { z } from "zod";

export const symbolSchema = z
  .string()
  .trim()
  .min(1)
  .max(20)
  .regex(/^[A-Za-z0-9.^=_-]+$/, "Invalid stock symbol.")
  .transform((symbol) => symbol.toUpperCase());

export const symbolParamsSchema = z.object({
  symbol: symbolSchema,
});

export const searchQuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(80);

export function invalidRequest(message = "Invalid request.") {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function upstreamError(message: string) {
  return NextResponse.json({ error: message }, { status: 502 });
}

export function getClientIp(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const firstForwardedIp = forwardedFor?.split(",")[0]?.trim();

  return (
    firstForwardedIp ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}
