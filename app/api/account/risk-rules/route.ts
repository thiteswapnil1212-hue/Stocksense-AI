import { NextResponse } from 'next/server';
import { z } from 'zod';
import { accountError, readJson, requireAccountUser } from '../../../../lib/server/account';
import { invalidRequest } from '../../../../lib/server/api';
import { queryRows } from '../../../../lib/server/neon-db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const profileSchema = z.object({
  capital: z.number().min(0).max(1_000_000_000),
  riskPerTrade: z.number().positive().max(100_000_000),
  dailyLossLimit: z.number().positive().max(100_000_000),
  maxTradesPerDay: z.number().int().min(1).max(200),
  segment: z.enum(['equity-intraday', 'equity-delivery', 'futures', 'options']),
});

export async function GET(request: Request) {
  const guard = await requireAccountUser(request, 'risk-rules');
  if (!guard.ok) return guard.response;
  try {
    const rows = await queryRows(
      'select * from public.risk_rules where user_id = $1',
      [guard.user.id],
    );
    const row = rows[0];
    return NextResponse.json({
      profile: row
        ? {
            capital: Number(row.capital_paise) / 100,
            riskPerTrade: Number(row.risk_per_trade_paise) / 100,
            dailyLossLimit: Number(row.daily_loss_limit_paise) / 100,
            maxTradesPerDay: Number(row.max_trades_per_day),
            segment: row.segment,
          }
        : null,
    });
  } catch (error) {
    return accountError(error);
  }
}

export async function PUT(request: Request) {
  const guard = await requireAccountUser(request, 'risk-rules');
  if (!guard.ok) return guard.response;
  let json: unknown;
  try {
    json = await readJson(request);
  } catch {
    return invalidRequest('Request body must be valid JSON.');
  }
  const parsed = profileSchema.safeParse(json);
  if (!parsed.success) return invalidRequest('Invalid risk profile.');
  const p = parsed.data;
  try {
    await queryRows(
      `insert into public.profiles (id, display_name) values ($1, $2)
       on conflict (id) do update set updated_at = now()`,
      [guard.user.id, guard.user.name],
    );
    await queryRows(
      `insert into public.risk_rules
         (user_id, capital_paise, risk_per_trade_paise, daily_loss_limit_paise,
          max_trades_per_day, segment, updated_at)
       values ($1, $2, $3, $4, $5, $6, now())
       on conflict (user_id) do update set
         capital_paise = excluded.capital_paise,
         risk_per_trade_paise = excluded.risk_per_trade_paise,
         daily_loss_limit_paise = excluded.daily_loss_limit_paise,
         max_trades_per_day = excluded.max_trades_per_day,
         segment = excluded.segment,
         updated_at = now()`,
      [
        guard.user.id,
        Math.round(p.capital * 100),
        Math.round(p.riskPerTrade * 100),
        Math.round(p.dailyLossLimit * 100),
        p.maxTradesPerDay,
        p.segment,
      ],
    );
    return NextResponse.json({ profile: p });
  } catch (error) {
    return accountError(error);
  }
}
