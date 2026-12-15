import { grossPnl, netPnl, type JournalTrade } from './journal';

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export type TaxBucket = 'STCG' | 'LTCG' | 'Intraday business' | 'F&O business';

export function taxBucket(t: JournalTrade): TaxBucket {
  if (t.segment === 'futures' || t.segment === 'options') return 'F&O business';
  if (t.segment === 'equity-intraday') return 'Intraday business';
  const days = (new Date(t.exitAt).getTime() - new Date(t.entryAt).getTime()) / 86400000;
  return days > 365 ? 'LTCG' : 'STCG';
}
export function financialYear(iso: string): string {
  const d = new Date(iso); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1;
  return `FY${y}-${String(y + 1).slice(2)}`;
}
export function advanceTaxQuarter(iso: string): string {
  const m = new Date(iso).getMonth();
  return m >= 3 && m <= 5 ? 'Q1 (Apr–Jun)' : m >= 6 && m <= 8 ? 'Q2 (Jul–Sep)'
    : m >= 9 && m <= 11 ? 'Q3 (Oct–Dec)' : 'Q4 (Jan–Mar)';
}
/** Estimated split of total charges when broker breakup is unavailable. Labelled estimate. */
export function estimateChargeBuckets(trades: JournalTrade[]) {
  const total = trades.reduce((a, t) => a + t.charges, 0);
  // Proportions are an educational estimate only; import breakup when available.
  return {
    brokerage: r2(total * 0.42), stt: r2(total * 0.34), exchangeAndSebi: r2(total * 0.08),
    stampDuty: r2(total * 0.04), gst: r2(total * 0.12), total: r2(total),
    note: 'Estimated split of entered/imported total charges — not a broker contract-note breakup.',
  };
}
export interface TaxRates { stcgPct: number; ltcgPct: number; ltcgExemption: number }
export const DEFAULT_TAX_RATES: TaxRates = { stcgPct: 20, ltcgPct: 12.5, ltcgExemption: 125000 };

export function truePnlAutopsy(trades: JournalTrade[], rates: TaxRates = DEFAULT_TAX_RATES) {
  const buckets = new Map<TaxBucket, JournalTrade[]>();
  for (const t of trades) buckets.set(taxBucket(t), [...(buckets.get(taxBucket(t)) ?? []), t]);
  const bucketStats = (['STCG', 'LTCG', 'Intraday business', 'F&O business'] as TaxBucket[]).map((bucket) => {
    const ts = buckets.get(bucket) ?? [];
    const net = r2(ts.reduce((a, t) => a + netPnl(t), 0));
    const taxable = bucket === 'LTCG' ? Math.max(0, net - rates.ltcgExemption) : Math.max(0, net);
    const estimatedTax = bucket === 'STCG' ? r2(taxable * rates.stcgPct / 100)
      : bucket === 'LTCG' ? r2(taxable * rates.ltcgPct / 100) : null; // slab-dependent
    return { bucket, trades: ts.length, grossPnl: r2(ts.reduce((a, t) => a + grossPnl(t), 0)),
      charges: r2(ts.reduce((a, t) => a + t.charges, 0)), netPnl: net, taxable, estimatedTax,
      tradeIds: ts.map((t) => t.id) };
  });
  const quarters = new Map<string, JournalTrade[]>();
  for (const t of trades) {
    const k = `${financialYear(t.exitAt)} · ${advanceTaxQuarter(t.exitAt)}`;
    quarters.set(k, [...(quarters.get(k) ?? []), t]);
  }
  const bySymbol = new Map<string, JournalTrade[]>();
  for (const t of trades) bySymbol.set(t.symbol, [...(bySymbol.get(t.symbol) ?? []), t]);
  return {
    trades: trades.length,
    grossPnl: r2(trades.reduce((a, t) => a + grossPnl(t), 0)),
    totalCharges: r2(trades.reduce((a, t) => a + t.charges, 0)),
    netPnl: r2(trades.reduce((a, t) => a + netPnl(t), 0)),
    chargeBuckets: estimateChargeBuckets(trades),
    bucketStats,
    quarters: [...quarters.entries()].sort().map(([quarter, ts]) => ({
      quarter, trades: ts.length, netPnl: r2(ts.reduce((a, t) => a + netPnl(t), 0)),
    })),
    symbols: [...bySymbol.entries()].map(([symbol, ts]) => ({
      symbol, trades: ts.length, netPnl: r2(ts.reduce((a, t) => a + netPnl(t), 0)),
      charges: r2(ts.reduce((a, t) => a + t.charges, 0)),
    })).sort((a, b) => a.netPnl - b.netPnl),
    disclaimer: 'Educational reconciliation only — not tax advice. STCG/LTCG rates are editable assumptions; intraday/F&O tax depends on your slab and set-off rules. Confirm with a CA.',
  };
}
export function caExportCsv(trades: JournalTrade[]): string {
  const esc = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const head = ['financial_year','advance_tax_quarter','tax_bucket','symbol','segment','direction',
    'entry_at','exit_at','entry_price','exit_price','quantity','gross_pnl','charges','net_pnl','source','external_id'];
  const lines = trades.map((t) => [financialYear(t.exitAt), advanceTaxQuarter(t.exitAt), taxBucket(t),
    t.symbol, t.segment, t.direction, t.entryAt, t.exitAt, t.entryPrice, t.exitPrice, t.quantity,
    grossPnl(t), t.charges, netPnl(t), t.source, t.externalId ?? ''].map(esc).join(','));
  return [head.join(','), ...lines].join('\n');
}

/* -------- Expiry-lottery guardrail -------- */
export interface ExpiryInput {
  underlying: string; spot: number; strike: number; optionType: 'CE' | 'PE';
  premium: number; bid: number; ask: number; lotSize: number; lots: number;
  daysToExpiry: number; expiryBudget: number; premiumDecayedThisExpiry: number;
  ivPct: number; gapPct: number;
}
export function expiryGuardrail(input: ExpiryInput) {
  const premiumPaid = r2(input.premium * input.lotSize * input.lots);
  const spreadPct = input.premium > 0 ? r2(((input.ask - input.bid) / input.premium) * 100) : 0;
  const otmDistancePct = input.spot > 0
    ? r2(Math.abs(input.strike - input.spot) / input.spot * 100) : 0;
  const isOtm = input.optionType === 'CE' ? input.strike > input.spot : input.strike < input.spot;
  const breakeven = input.optionType === 'CE' ? input.strike + input.premium : input.strike - input.premium;
  const requiredMovePct = input.spot > 0
    ? r2(Math.abs(breakeven - input.spot) / input.spot * 100) : 0;
  const budgetUsedPct = input.expiryBudget > 0
    ? r2(((input.premiumDecayedThisExpiry + premiumPaid) / input.expiryBudget) * 100) : 0;
  // Crude educational scenario: adverse gap + IV crush haircut on remaining premium.
  const adverseGapLoss = r2(premiumPaid * Math.min(1, Math.abs(input.gapPct) / 3));
  const ivCrushLoss = r2(premiumPaid * Math.min(0.8, Math.max(0, input.ivPct - 15) / 100));
  const scenarioLoss = r2(Math.min(premiumPaid, adverseGapLoss + ivCrushLoss));
  const warnings: string[] = [];
  if (budgetUsedPct > 100) warnings.push('STOP: this exceeds your per-expiry premium budget.');
  else if (budgetUsedPct > 70) warnings.push('Over 70% of per-expiry premium budget would be used.');
  if (spreadPct > 8) warnings.push(`Spread is ${spreadPct}% of premium — entering/exiting itself is expensive.`);
  if (input.daysToExpiry <= 1 && isOtm && otmDistancePct > 1)
    warnings.push('Near-expiry far-OTM option: most of this premium is lottery, not plan.');
  if (requiredMovePct > 2) warnings.push(`Underlying must move ${requiredMovePct}% just to break even.`);
  if (input.premiumDecayedThisExpiry > 0)
    warnings.push(`Already decayed ₹${input.premiumDecayedThisExpiry.toLocaleString('en-IN')} this expiry.`);
  const verdict = budgetUsedPct > 100 ? 'STOP' : warnings.length ? 'CAUTION' : 'WITHIN BUDGET';
  return { premiumPaid, spreadPct, otmDistancePct, isOtm, breakeven: r2(breakeven),
    requiredMovePct, budgetUsedPct, scenarioLoss, warnings, verdict,
    note: 'Scenario loss is a crude educational haircut, not an option-pricing model or prediction.' };
}
