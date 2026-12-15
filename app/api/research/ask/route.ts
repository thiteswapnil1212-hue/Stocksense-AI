import { NextResponse } from 'next/server';
import { z } from 'zod';
import { searchFilings, SAMPLE_FILINGS, type FilingDocument } from '../../../../lib/domain/research';
import { consumeRateLimit } from '../../../../lib/server/redis';
import { getClientIp, invalidRequest } from '../../../../lib/server/api';

const schema = z.object({
  question: z.string().trim().min(3).max(500),
  asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  company: z.string().trim().max(40).optional(),
  documents: z.array(z.object({
    id: z.string().max(80), title: z.string().max(200), company: z.string().max(40),
    source: z.string().max(200), publishedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    text: z.string().max(20000), origin: z.enum(['sample', 'user']),
  })).max(20).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return invalidRequest('Invalid research question.');
  const limit = await consumeRateLimit(`research:${getClientIp(request)}`, 30, 600);
  if (!limit.allowed) return NextResponse.json({ error: 'Rate limit exceeded.' }, { status: 429 });
  const docs: FilingDocument[] = [...SAMPLE_FILINGS, ...(parsed.data.documents ?? [])];
  const result = searchFilings(docs, parsed.data.question, {
    asOf: parsed.data.asOf, company: parsed.data.company,
  });
  return NextResponse.json({
    ...result,
    disclaimer: 'Cited retrieval from sample/user documents only. Not investment advice or a recommendation.',
  });
}
