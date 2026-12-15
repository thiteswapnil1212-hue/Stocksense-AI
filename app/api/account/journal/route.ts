import { NextResponse } from 'next/server';
import { z } from 'zod';
import { grossPnl, netPnl, type JournalTrade } from '../../../../lib/domain/journal';
import { accountError, readJson, requireAccountUser } from '../../../../lib/server/account';
import { invalidRequest } from '../../../../lib/server/api';
import { queryRows } from '../../../../lib/server/neon-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const tradeSchema = z.object({
  id: z.string().uuid(),
  source: z.enum(['manual', 'import', 'sample']),
  symbol: z.string().trim().min(1).max(32),
  segment: z.enum(['equity-intraday', 'equity-delivery', 'futures', 'options']),
  direction: z.enum(['long', 'short']),
  entryAt: z.string().datetime(),
  exitAt: z.string().datetime(),
  entryPrice: z.number().positive(),
  exitPrice: z.number().positive(),
  quantity: z.number().positive(),
  charges: z.number().min(0),
  setup: z.string().max(160),
  planned: z.boolean().nullable(),
  planAdherence: z.enum(['followed', 'partial', 'broke', 'unknown']),
  emotion: z.string().max(80),
  notes: z.string().max(4000),
  mistakeTags: z.array(z.string().max(80)).max(30),
  riskAmount: z.number().positive().nullable(),
  externalId: z.string().max(200).optional(),
});
const addSchema = z.object({
  trades: z.array(tradeSchema).min(1).max(1000),
  importMeta: z
    .object({
      name: z.string().max(300),
      brokerHint: z.string().max(120).nullable().optional(),
      format: z.enum(['executions', 'completed']),
      totalRows: z.number().int().min(0),
      failedRows: z.number().int().min(0),
      duplicateRows: z.number().int().min(0),
      unmatchedRows: z.number().int().min(0),
      errors: z.array(z.unknown()).max(500),
    })
    .optional(),
  memories: z
    .array(
      z.object({
        id: z.string().max(160),
        label: z.string().max(300),
        detail: z.string().max(2000),
        tradeIds: z.array(z.string()).max(500),
        evidenceCount: z.number().int().min(0),
      }),
    )
    .max(100)
    .optional(),
});
const reviewSchema = z.object({
  tradeId: z.string().uuid(),
  review: z.object({
    followedPlan: z.boolean().nullable(),
    exitReason: z.string().max(2000),
    mistake: z.string().max(2000),
    lesson: z.string().max(2000),
    rating: z.number().int().min(1).max(5),
    reviewedAt: z.string().datetime(),
  }),
  memories: addSchema.shape.memories,
});

async function saveMemories(
  userId: string,
  memories: z.infer<typeof addSchema>['memories'],
) {
  for (const memory of memories ?? []) {
    await queryRows(
      `insert into public.memories
         (user_id, layer, memory_key, label, detail, evidence_trade_ids,
          evidence_count, updated_at)
       values ($1, 'pattern', $2, $3, $4, $5::uuid[], $6, now())
       on conflict (user_id, layer, memory_key) do update set
         label = excluded.label, detail = excluded.detail,
         evidence_trade_ids = excluded.evidence_trade_ids,
         evidence_count = excluded.evidence_count, updated_at = now()`,
      [
        userId,
        memory.id,
        memory.label,
        memory.detail,
        memory.tradeIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id)),
        memory.evidenceCount,
      ],
    );
  }
}

export async function GET(request: Request) {
  const guard = await requireAccountUser(request, 'journal');
  if (!guard.ok) return guard.response;
  try {
    const [trades, reviews] = await Promise.all([
      queryRows(
        `select * from public.trades where user_id = $1
         order by exit_at desc limit 500`,
        [guard.user.id],
      ),
      queryRows('select * from public.trade_reviews where user_id = $1', [guard.user.id]),
    ]);
    return NextResponse.json({ trades, reviews });
  } catch (error) {
    return accountError(error);
  }
}

export async function POST(request: Request) {
  const guard = await requireAccountUser(request, 'journal', 60);
  if (!guard.ok) return guard.response;
  let json: unknown;
  try {
    json = await readJson(request);
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = addSchema.safeParse(json);
  if (!parsed.success) return invalidRequest('Invalid journal trades.');
  try {
    let importId: string | null = null;
    if (parsed.data.importMeta) {
      const meta = parsed.data.importMeta;
      const rows = await queryRows(
        `insert into public.imports
           (user_id, source_name, broker_hint, format, total_rows, imported_rows,
            failed_rows, duplicate_rows, unmatched_rows, errors)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb) returning id`,
        [
          guard.user.id,
          meta.name,
          meta.brokerHint ?? null,
          meta.format,
          meta.totalRows,
          parsed.data.trades.length,
          meta.failedRows,
          meta.duplicateRows,
          meta.unmatchedRows,
          JSON.stringify(meta.errors),
        ],
      );
      importId = String(rows[0].id);
    }
    for (const trade of parsed.data.trades) {
      const journalTrade = trade as JournalTrade;
      await queryRows(
        `insert into public.trades
           (id, user_id, import_id, source, external_id, symbol, segment, direction,
            entry_at, exit_at, entry_price, exit_price, quantity, charges_paise,
            gross_pnl_paise, net_pnl_paise, setup, planned, plan_adherence,
            emotion, notes, mistake_tags, risk_amount_paise)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
         on conflict (id) do nothing`,
        [
          trade.id,
          guard.user.id,
          importId,
          trade.source === 'import' ? 'import' : 'manual',
          trade.externalId ?? null,
          trade.symbol.toUpperCase(),
          trade.segment,
          trade.direction,
          trade.entryAt,
          trade.exitAt,
          trade.entryPrice,
          trade.exitPrice,
          trade.quantity,
          Math.round(trade.charges * 100),
          Math.round(grossPnl(journalTrade) * 100),
          Math.round(netPnl(journalTrade) * 100),
          trade.setup || null,
          trade.planned,
          trade.planAdherence,
          trade.emotion || null,
          trade.notes || null,
          trade.mistakeTags,
          trade.riskAmount ? Math.round(trade.riskAmount * 100) : null,
        ],
      );
    }
    await saveMemories(guard.user.id, parsed.data.memories);
    return NextResponse.json({ ok: true, importId });
  } catch (error) {
    return accountError(error);
  }
}

export async function PUT(request: Request) {
  const guard = await requireAccountUser(request, 'journal');
  if (!guard.ok) return guard.response;
  let json: unknown;
  try {
    json = await readJson(request);
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = reviewSchema.safeParse(json);
  if (!parsed.success) return invalidRequest('Invalid trade review.');
  const { tradeId, review } = parsed.data;
  try {
    const owned = await queryRows(
      'select id from public.trades where id = $1 and user_id = $2',
      [tradeId, guard.user.id],
    );
    if (!owned.length) {
      return NextResponse.json({ error: 'Trade not found.' }, { status: 404 });
    }
    await queryRows(
      `insert into public.trade_reviews
         (user_id, trade_id, followed_plan, exit_reason, mistake, lesson, rating,
          reviewed_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$8)
       on conflict (user_id, trade_id) do update set
         followed_plan = excluded.followed_plan,
         exit_reason = excluded.exit_reason,
         mistake = excluded.mistake,
         lesson = excluded.lesson,
         rating = excluded.rating,
         reviewed_at = excluded.reviewed_at,
         updated_at = excluded.updated_at`,
      [
        guard.user.id,
        tradeId,
        review.followedPlan,
        review.exitReason || null,
        review.mistake || null,
        review.lesson || null,
        review.rating,
        review.reviewedAt,
      ],
    );
    await saveMemories(guard.user.id, parsed.data.memories);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return accountError(error);
  }
}

export async function DELETE(request: Request) {
  const guard = await requireAccountUser(request, 'journal');
  if (!guard.ok) return guard.response;
  const id = new URL(request.url).searchParams.get('id');
  try {
    if (id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return invalidRequest('Invalid trade id.');
      await queryRows('delete from public.trades where id = $1 and user_id = $2', [
        id,
        guard.user.id,
      ]);
    } else {
      await queryRows('delete from public.trade_reviews where user_id = $1', [guard.user.id]);
      await queryRows('delete from public.memories where user_id = $1', [guard.user.id]);
      await queryRows('delete from public.trades where user_id = $1', [guard.user.id]);
      await queryRows('delete from public.imports where user_id = $1', [guard.user.id]);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return accountError(error);
  }
}
