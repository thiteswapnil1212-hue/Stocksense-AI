import { NextResponse } from 'next/server';
import { z } from 'zod';
import { accountError, readJson, requireAccountUser } from '../../../../lib/server/account';
import { invalidRequest } from '../../../../lib/server/api';
import { queryRows } from '../../../../lib/server/neon-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const segment = z.enum(['equity-intraday', 'equity-delivery', 'futures', 'options']);
const saveSchema = z.object({
  plan: z.object({
    symbol: z.string().trim().min(1).max(32),
    segment,
    direction: z.enum(['long', 'short']),
    entryPrice: z.number().positive(),
    stopLossPrice: z.number().positive(),
    targetPrice: z.number().positive(),
    quantity: z.number().int().positive(),
    lotSize: z.number().int().positive().optional(),
    setup: z.string().max(120).optional(),
    reason: z.string().max(1000).optional(),
    source: z.enum(['self', 'social', 'news', 'other']).optional(),
  }),
  result: z.object({
    verdict: z.enum(['PASS', 'RESIZE', 'STOP']),
    correctedQuantity: z.number().int().min(0),
    plannedLoss: z.number(),
    plannedProfit: z.number(),
    breakevenPrice: z.number(),
    checkedAt: z.string().datetime(),
    explanation: z.string().max(4000),
    charges: z.object({ total: z.number() }),
    steps: z
      .array(
        z.object({
          agent: z.string().max(80),
          tool: z.string().max(120),
          status: z.enum(['pass', 'warn', 'stop']),
          summary: z.string().max(1000),
          output: z.record(z.string(), z.unknown()).optional(),
        }),
      )
      .max(20)
      .optional(),
  }),
});
const overrideSchema = z.object({
  id: z.string().uuid(),
  overrideReason: z.string().trim().min(1).max(1000),
  verdict: z.enum(['PASS', 'RESIZE', 'STOP']).optional(),
});

export async function GET(request: Request) {
  const guard = await requireAccountUser(request, 'plans');
  if (!guard.ok) return guard.response;
  try {
    const rows = await queryRows(
      `select * from public.trade_plans where user_id = $1
       order by checked_at desc limit 25`,
      [guard.user.id],
    );
    return NextResponse.json({ plans: rows });
  } catch (error) {
    return accountError(error);
  }
}

export async function POST(request: Request) {
  const guard = await requireAccountUser(request, 'plans');
  if (!guard.ok) return guard.response;
  let json: unknown;
  try {
    json = await readJson(request);
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = saveSchema.safeParse(json);
  if (!parsed.success) return invalidRequest('Invalid trade plan record.');
  const { plan, result } = parsed.data;
  try {
    const saved = await queryRows(
      `insert into public.trade_plans
         (user_id, symbol, segment, direction, entry_price, stop_loss_price,
          target_price, quantity, lot_size, setup, reason, source, verdict,
          corrected_quantity, planned_loss_paise, planned_profit_paise,
          estimated_charges_paise, breakeven_price, checked_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
       returning id`,
      [
        guard.user.id,
        plan.symbol.toUpperCase(),
        plan.segment,
        plan.direction,
        plan.entryPrice,
        plan.stopLossPrice,
        plan.targetPrice,
        plan.quantity,
        plan.lotSize ?? 1,
        plan.setup ?? null,
        plan.reason ?? null,
        plan.source ?? 'self',
        result.verdict,
        result.correctedQuantity,
        Math.round(result.plannedLoss * 100),
        Math.round(result.plannedProfit * 100),
        Math.round(result.charges.total * 100),
        result.breakevenPrice,
        result.checkedAt,
      ],
    );
    const planId = String(saved[0].id);
    const runs = await queryRows(
      `insert into public.agent_runs (user_id, trade_plan_id, verdict, explanation)
       values ($1, $2, $3, $4) returning id`,
      [guard.user.id, planId, result.verdict, result.explanation],
    );
    const runId = String(runs[0].id);
    for (const step of result.steps ?? []) {
      await queryRows(
        `insert into public.agent_steps
           (user_id, agent_run_id, agent, tool, status, summary, output)
         values ($1,$2,$3,$4,$5,$6,$7::jsonb)`,
        [
          guard.user.id,
          runId,
          step.agent,
          step.tool,
          step.status,
          step.summary,
          JSON.stringify(step.output ?? {}),
        ],
      );
    }
    await queryRows(
      `insert into public.audit_logs (user_id, action, entity_type, entity_id, metadata)
       values ($1, 'trade_plan_checked', 'trade_plan', $2, $3::jsonb)`,
      [guard.user.id, planId, JSON.stringify({ verdict: result.verdict })],
    );
    return NextResponse.json({ id: planId });
  } catch (error) {
    return accountError(error);
  }
}

export async function PATCH(request: Request) {
  const guard = await requireAccountUser(request, 'plans');
  if (!guard.ok) return guard.response;
  let json: unknown;
  try {
    json = await readJson(request);
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = overrideSchema.safeParse(json);
  if (!parsed.success) return invalidRequest('Invalid override record.');
  try {
    const rows = await queryRows(
      `update public.trade_plans set override_reason = $3
       where id = $1 and user_id = $2 returning id`,
      [parsed.data.id, guard.user.id, parsed.data.overrideReason],
    );
    if (!rows.length) {
      return NextResponse.json({ error: 'Plan not found.' }, { status: 404 });
    }
    await queryRows(
      `insert into public.audit_logs (user_id, action, entity_type, entity_id, metadata)
       values ($1, 'guardrail_override_recorded', 'trade_plan', $2, $3::jsonb)`,
      [guard.user.id, parsed.data.id, JSON.stringify({ verdict: parsed.data.verdict ?? null })],
    );
    return NextResponse.json({ ok: true });
  } catch (error) {
    return accountError(error);
  }
}
