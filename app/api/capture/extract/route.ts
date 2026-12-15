import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { z } from 'zod';
import { consumeRateLimit } from '../../../../lib/server/redis';
import { getClientIp, invalidRequest } from '../../../../lib/server/api';

const schema = z.object({
  imageDataUrl: z.string().startsWith('data:image/').max(2_200_000),
});

export async function POST(request: Request) {
  if (process.env.ENABLE_AI_ANALYSIS !== 'true' || !process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: 'Vision extraction is not enabled. Use manual confirm.' },
      { status: 503 },
    );
  }
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return invalidRequest('Invalid image payload.');
  const limit = await consumeRateLimit(`capture:${getClientIp(request)}`, 10, 600);
  if (!limit.allowed) return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });

  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 20_000, maxRetries: 1 });
  const completion = await client.chat.completions.create({
    model: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: 'Extract only visible trade-plan fields from the chart screenshot as JSON: symbol, direction (long/short), entryPrice, stopLossPrice, targetPrice, quantity. Use null when not visible. Never predict price or recommend a trade.',
      },
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Extract visible fields only.' },
          { type: 'image_url', image_url: { url: parsed.data.imageDataUrl } },
        ],
      },
    ],
  }).catch(() => null);
  const raw = completion?.choices[0]?.message?.content;
  if (!raw) return NextResponse.json({ error: 'Vision extraction failed. Use manual confirm.' }, { status: 502 });
  try {
    const extracted = JSON.parse(raw) as Record<string, unknown>;
    const matched = Object.entries(extracted).filter(([, v]) => v !== null && v !== undefined).map(([k]) => k);
    return NextResponse.json({
      extracted: { ...extracted, confidence: matched.length / 6, matched, raw: 'vision' },
      disclaimer: 'Confirm every field before saving. Extraction is not a prediction.',
    });
  } catch {
    return NextResponse.json({ error: 'Vision output was not valid JSON. Use manual confirm.' }, { status: 502 });
  }
}
