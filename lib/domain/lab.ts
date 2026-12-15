const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export interface PriceBar { date: string; close: number }
export function samplePriceSeries(days = 260, seed = 42): PriceBar[] {
  let s = seed; const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const bars: PriceBar[] = []; let price = 1000;
  const start = new Date(); start.setDate(start.getDate() - days);
  for (let i = 0; i < days; i++) {
    const drift = Math.sin(i / 28) * 0.004;
    price = Math.max(50, price * (1 + drift + (rand() - 0.485) * 0.018));
    const d = new Date(start); d.setDate(d.getDate() + i);
    bars.push({ date: d.toISOString().slice(0, 10), close: r2(price) });
  }
  return bars;
}
export function parsePriceCsv(text: string): { bars: PriceBar[]; errors: string[] } {
  const lines = text.trim().split(/\r?\n/); const bars: PriceBar[] = []; const errors: string[] = [];
  if (lines.length < 2) return { bars, errors: ['CSV needs header + rows (date,close).'] };
  const head = lines[0].toLowerCase().split(/[,\t;]/).map((h) => h.trim());
  const di = head.findIndex((h) => h.includes('date')); const ci = head.findIndex((h) => h.includes('close'));
  if (di < 0 || ci < 0) return { bars, errors: ['Header must contain date and close columns.'] };
  lines.slice(1).forEach((line, i) => {
    const cells = line.split(/[,\t;]/); const close = Number((cells[ci] ?? '').replace(/[₹,\s]/g, ''));
    const date = (cells[di] ?? '').trim();
    if (!date || !Number.isFinite(close) || close <= 0) errors.push(`Row ${i + 2}: invalid date/close.`);
    else bars.push({ date, close });
  });
  return { bars: bars.sort((a, b) => a.date.localeCompare(b.date)), errors };
}
export type StrategyKind = 'ma-crossover' | 'rsi-mean-reversion' | 'breakout';
export interface BacktestConfig {
  strategy: StrategyKind; fast: number; slow: number; rsiBuy: number; rsiSell: number;
  breakoutDays: number; capital: number; costPctPerTrade: number; slippagePct: number;
}
export const DEFAULT_BACKTEST: BacktestConfig = {
  strategy: 'ma-crossover', fast: 10, slow: 30, rsiBuy: 30, rsiSell: 55,
  breakoutDays: 20, capital: 200000, costPctPerTrade: 0.08, slippagePct: 0.05,
};
function sma(values: number[], period: number, end: number): number | null {
  if (end + 1 < period) return null;
  return values.slice(end + 1 - period, end + 1).reduce((a, b) => a + b, 0) / period;
}
function rsi(values: number[], period: number, end: number): number | null {
  if (end < period) return null;
  let gain = 0; let loss = 0;
  for (let i = end - period + 1; i <= end; i++) {
    const diff = values[i] - values[i - 1];
    if (diff > 0) gain += diff; else loss -= diff;
  }
  if (loss === 0) return 100;
  return 100 - 100 / (1 + gain / loss);
}
export interface BacktestTrade { entryDate: string; exitDate: string; entry: number; exit: number; netReturnPct: number }
function runSegment(bars: PriceBar[], cfg: BacktestConfig) {
  const closes = bars.map((b) => b.close);
  const trades: BacktestTrade[] = []; let inPos = false; let entry = 0; let entryDate = '';
  const cost = (cfg.costPctPerTrade + cfg.slippagePct) / 100;
  for (let i = 1; i < bars.length; i++) {
    let buy = false; let sell = false;
    if (cfg.strategy === 'ma-crossover') {
      const f = sma(closes, cfg.fast, i); const s = sma(closes, cfg.slow, i);
      const pf = sma(closes, cfg.fast, i - 1); const ps = sma(closes, cfg.slow, i - 1);
      if (f && s && pf && ps) { buy = pf <= ps && f > s; sell = pf >= ps && f < s; }
    } else if (cfg.strategy === 'rsi-mean-reversion') {
      const r = rsi(closes, 14, i); const pr = rsi(closes, 14, i - 1);
      if (r !== null && pr !== null) { buy = pr >= cfg.rsiBuy && r < cfg.rsiBuy; sell = r > cfg.rsiSell; }
    } else if (i >= cfg.breakoutDays) {
      const priorHigh = Math.max(...closes.slice(i - cfg.breakoutDays, i));
      const priorLow = Math.min(...closes.slice(i - cfg.breakoutDays, i));
      buy = closes[i] > priorHigh; sell = closes[i] < priorLow;
    }
    if (!inPos && buy) { inPos = true; entry = closes[i] * (1 + cost); entryDate = bars[i].date; }
    else if (inPos && sell) {
      const exit = closes[i] * (1 - cost);
      trades.push({ entryDate, exitDate: bars[i].date, entry: r2(entry), exit: r2(exit),
        netReturnPct: r2((exit / entry - 1) * 100) });
      inPos = false;
    }
  }
  let equity = cfg.capital; let peak = equity; let maxDd = 0;
  const curve: number[] = [equity];
  for (const t of trades) {
    equity *= 1 + t.netReturnPct / 100; curve.push(r2(equity));
    peak = Math.max(peak, equity); maxDd = Math.max(maxDd, (peak - equity) / peak * 100);
  }
  const wins = trades.filter((t) => t.netReturnPct > 0);
  return { trades, finalEquity: r2(equity), totalReturnPct: r2((equity / cfg.capital - 1) * 100),
    maxDrawdownPct: r2(maxDd), winRate: trades.length ? Math.round(wins.length / trades.length * 100) : 0, curve };
}
export function runBacktest(bars: PriceBar[], cfg: BacktestConfig, priorTrials: number) {
  const split = Math.floor(bars.length * 0.7);
  const inSample = runSegment(bars.slice(0, split), cfg);
  const outSample = runSegment(bars.slice(split), cfg);
  const trialCount = priorTrials + 1;
  const warnings: string[] = [];
  if (trialCount >= 20) warnings.push(`${trialCount} trials tried — best-looking result is likely overfit. Deflated Sharpe would punish this.`);
  else if (trialCount >= 5) warnings.push(`${trialCount} trials tried — treat in-sample returns with suspicion.`);
  if (outSample.totalReturnPct < inSample.totalReturnPct - 10)
    warnings.push('Out-of-sample return is far below in-sample — possible overfitting/regime dependence.');
  if (!outSample.trades.length) warnings.push('No out-of-sample trades — strategy is unproven forward.');
  return { inSample, outSample, trialCount, warnings,
    note: 'Costs+slippage applied per side. Sample/imported EOD data only; survivorship and corporate actions not handled.' };
}
/* Scenario simulator */
export interface ScenarioInput {
  positionValue: number; direction: 'long' | 'short'; gapPct: number;
  ivChangePct: number; optionPremiumPaid: number; liquidityHaircutPct: number;
  marginIncreasePct: number; currentMargin: number;
}
export function runScenario(input: ScenarioInput) {
  const gapPnl = r2(input.positionValue * (input.gapPct / 100) * (input.direction === 'long' ? 1 : -1));
  const ivPnl = r2(input.optionPremiumPaid * (input.ivChangePct / 100) * 0.5);
  const liquidityCost = r2(input.positionValue * input.liquidityHaircutPct / 100);
  const extraMargin = r2(input.currentMargin * input.marginIncreasePct / 100);
  return { gapPnl, ivPnl, liquidityCost, extraMargin,
    worstCasePnl: r2(gapPnl + ivPnl - liquidityCost),
    note: 'Educational stress arithmetic, not a prediction or pricing model.' };
}
/* Material-change alert triage */
export interface AlertEvent {
  id: string; symbol: string; kind: string; headline: string; source: string;
  publishedAt: string; origin: 'sample' | 'user';
}
const MATERIALITY: Record<string, number> = {
  results: 90, pledge: 85, 'bulk-deal': 70, rating: 75, 'order-win': 65,
  'management-change': 80, 'price-move': 25, 'social-buzz': 10, filing: 60,
};
export function triageAlerts(events: AlertEvent[], watchlist: string[] = []) {
  const seen = new Set<string>(); const kept: Array<AlertEvent & { score: number; reason: string }> = [];
  let duplicates = 0; let suppressed = 0;
  for (const e of events) {
    const key = `${e.symbol.toUpperCase()}|${e.kind}|${e.headline.toLowerCase().slice(0, 60)}`;
    if (seen.has(key)) { duplicates++; continue; }
    seen.add(key);
    let score = MATERIALITY[e.kind] ?? 40;
    if (watchlist.map((s) => s.toUpperCase()).includes(e.symbol.toUpperCase())) score += 15;
    if (score < 50) { suppressed++; continue; }
    kept.push({ ...e, score: Math.min(100, score),
      reason: score >= 85 ? 'Material — read the source today.' : 'Relevant — review with source before acting.' });
  }
  return { alerts: kept.sort((a, b) => b.score - a.score), duplicates, suppressed };
}
export const SAMPLE_ALERTS: AlertEvent[] = [
  { id: 'sample-a1', symbol: 'RELIANCE', kind: 'results', headline: 'Sample: quarterly results published', source: 'SAMPLE feed', publishedAt: '2026-12-14', origin: 'sample' },
  { id: 'sample-a2', symbol: 'RELIANCE', kind: 'results', headline: 'Sample: quarterly results published', source: 'SAMPLE feed duplicate', publishedAt: '2026-12-14', origin: 'sample' },
  { id: 'sample-a3', symbol: 'TCS', kind: 'price-move', headline: 'Sample: stock moved 1.2% intraday', source: 'SAMPLE feed', publishedAt: '2026-12-14', origin: 'sample' },
  { id: 'sample-a4', symbol: 'EXAMPLE FINANCE', kind: 'pledge', headline: 'Sample: promoter pledge increased', source: 'SAMPLE feed', publishedAt: '2026-12-13', origin: 'sample' },
  { id: 'sample-a5', symbol: 'INFY', kind: 'social-buzz', headline: 'Sample: trending on social media', source: 'SAMPLE feed', publishedAt: '2026-12-14', origin: 'sample' },
];
