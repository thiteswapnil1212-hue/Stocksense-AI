import { NextResponse } from 'next/server';
import { z } from 'zod';
import OpenAI from 'openai';
import { checkTradePlan } from '../../../../lib/domain/trade-check';
import { getClientIp, invalidRequest } from '../../../../lib/server/api';
import { consumeRateLimit } from '../../../../lib/server/redis';

export const runtime = 'nodejs';

const segmentSchema = z.enum(['equity-intraday', 'equity-delivery', 'futures', 'options']);
const bodySchema = z.object({
  profile: z.object({
    capital: z.number().min(0).max(1_000_000_000),
    riskPerTrade: z.number().positive().max(100_000_000),
    dailyLossLimit: z.number().positive().max(100_000_000),
    maxTradesPerDay: z.number().int().min(1).max(200),
    segment: segmentSchema,
  }),
  plan: z.object({
    symbol: z.string().trim().min(1).max(32),
    segment: segmentSchema,
    direction: z.enum(['long', 'short']),
    entryPrice: z.number().positive().max(10_000_000),
    stopLossPrice: z.number().positive().max(10_000_000),
    targetPrice: z.number().positive().max(10_000_000),
    quantity: z.number().int().positive().max(10_000_000),
    lotSize: z.number().int().positive().max(100_000).optional(),
    setup: z.string().trim().max(120).optional(),
    reason: z.string().trim().max(1000).optional(),
    source: z.enum(['self', 'social', 'news', 'other']).optional(),
    coolingConfirmed: z.boolean().optional(),
  }),
  context: z
    .object({
      tradesToday: z.number().int().min(0).max(1000).optional(),
      realizedPnlToday: z.number().min(-100_000_000).max(100_000_000).optional(),
      baselineQuantity: z.number().positive().max(10_000_000).nullable().optional(),
      lastLossAt: z.string().datetime().nullable().optional(),
    })
    .optional(),
});

async function optionalExplanation(result: ReturnType<typeof checkTradePlan>) {
  if (process.env.ENABLE_AI_ANALYSIS !== 'true' || !process.env.OPENAI_API_KEY) {
    return null;
  }
  try {
    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 12_000,
      maxRetries: 0,
    });
    const response = await client.chat.completions.create({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0,
      max_tokens: 180,
      messages: [
        {
          role: 'system',
          content:
            'Explain a deterministic trading guardrail verdict in plain language. Do not give buy/sell advice, targets, predictions, or new numbers. Use only the supplied verdict, reasons and warnings.',
        },
        {
          role: 'user',
          content: JSON.stringify({
            verdict: result.verdict,
            correctedQuantity: result.correctedQuantity,
            plannedLoss: result.plannedLoss,
            reasons: result.reasons,
            warnings: result.warnings,
          }),
        },
      ],
    });
    return response.choices[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const rate = await consumeRateLimit(`plans-check:${getClientIp(request)}`, 60, 600);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many plan checks. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return invalidRequest(parsed.error.issues[0]?.message ?? 'Invalid trade plan.');
  }

  const result = checkTradePlan(parsed.data.profile, parsed.data.plan, parsed.data.context ?? {});
  const llmExplanation = await optionalExplanation(result);
  return NextResponse.json({
    ...result,
    explanation: llmExplanation ?? result.explanation,
    explanationSource: llmExplanation ? 'llm-verified-inputs' : 'deterministic',
  });
}
