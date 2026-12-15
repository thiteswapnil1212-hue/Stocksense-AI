import type { Direction, Segment } from './trade-check';

export type PlanAdherence = 'followed' | 'partial' | 'broke' | 'unknown';
export type JournalSource = 'manual' | 'import' | 'sample';

export interface TradeReview {
  followedPlan: boolean | null;
  exitReason: string;
  mistake: string;
  lesson: string;
  rating: number;
  reviewedAt: string;
}

export interface JournalTrade {
  id: string;
  source: JournalSource;
  symbol: string;
  segment: Segment;
  direction: Direction;
  entryAt: string;
  exitAt: string;
  entryPrice: number;
  exitPrice: number;
  quantity: number;
  charges: number;
  setup: string;
  planned: boolean | null;
  planAdherence: PlanAdherence;
  emotion: string;
  notes: string;
  mistakeTags: string[];
  riskAmount: number | null;
  externalId?: string;
  importBatchId?: string;
  review?: TradeReview;
}

export interface Execution {
  id: string;
  row: number;
  symbol: string;
  segment: Segment;
  side: 'buy' | 'sell';
  executedAt: string;
  price: number;
  quantity: number;
  charges: number;
  externalId?: string;
  setup?: string;
}

export interface CsvError { row: number; message: string }
export interface CsvImportPreview {
  format: 'executions' | 'completed';
  brokerHint: string;
  trades: JournalTrade[];
  executions: Execution[];
  unmatched: Execution[];
  errors: CsvError[];
  totalRows: number;
}

export interface PlanHistoryLike {
  overrideReason?: string;
  resultPnl?: number | null;
  result?: { verdict?: string };
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const grossPnl = (t: JournalTrade) =>
  round2((t.direction === 'long' ? t.exitPrice - t.entryPrice : t.entryPrice - t.exitPrice) * t.quantity);
export const netPnl = (t: JournalTrade) => round2(grossPnl(t) - t.charges);
export const holdingMinutes = (t: JournalTrade) =>
  Math.max(0, (new Date(t.exitAt).getTime() - new Date(t.entryAt).getTime()) / 60000);
export const rMultiple = (t: JournalTrade) =>
  t.riskAmount && t.riskAmount > 0 ? round2(netPnl(t) / t.riskAmount) : null;

export function tradeDedupeKey(t: JournalTrade): string {
  if (t.externalId) return `ext:${t.externalId.trim().toLowerCase()}`;
  return [t.symbol.toUpperCase(), t.segment, t.direction, t.entryAt, t.exitAt,
    t.entryPrice, t.exitPrice, t.quantity].join('|');
}
function dedupeKeys(t: JournalTrade): string[] {
  const tuple = [t.symbol.toUpperCase(), t.segment, t.direction, t.entryAt, t.exitAt,
    t.entryPrice, t.exitPrice, t.quantity].join('|');
  return t.externalId ? [`ext:${t.externalId.trim().toLowerCase()}`, tuple] : [tuple];
}
export function markDuplicates(incoming: JournalTrade[], existing: JournalTrade[]) {
  const seen = new Set(existing.flatMap(dedupeKeys));
  const fresh: JournalTrade[] = []; const duplicates: JournalTrade[] = [];
  for (const t of incoming) {
    const keys = dedupeKeys(t);
    if (keys.some((k) => seen.has(k))) duplicates.push(t);
    else { keys.forEach((k) => seen.add(k)); fresh.push(t); }
  }
  return { fresh, duplicates };
}

/* ---------------- CSV parsing ---------------- */
function splitCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/)[0] ?? '';
  const delim = ['\t', ';', ','].sort((a, b) =>
    firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows: string[][] = []; let row: string[] = []; let cell = ''; let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell.trim()); cell = ''; }
    else if (c === '\n') { row.push(cell.trim()); cell = ''; if (row.some(Boolean)) rows.push(row); row = []; }
    else if (c !== '\r') cell += c;
  }
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row);
  return rows;
}
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIASES: Record<string, string[]> = {
  symbol: ['symbol','tradingsymbol','instrument','instrumentname','scrip','security','stock','stockname','ticker','contract','scripname'],
  side: ['tradetype','transactiontype','buysell','side','action','buyorsell'],
  quantity: ['quantity','qty','tradedquantity','shares','units','quantitytraded'],
  price: ['price','tradeprice','averageprice','avgprice','rate','executionprice','tradedprice'],
  date: ['tradedate','date','datetime','timestamp','executiontime','orderexecutiontime','tradeexecutiontime'],
  time: ['tradetime','time','executiontimeonly'],
  charges: ['charges','totalcharges','fees','totalfees','brokerageandtaxes','chargesandtaxes'],
  brokerage: ['brokerage'], stt: ['stt'], exchangeCharges: ['exchangecharges','transactioncharges'],
  gst: ['gst'], stampDuty: ['stampduty'], sebiCharges: ['sebicharges'],
  segment: ['segment','product','market','exchangesegment','producttype'],
  setup: ['setup','strategy'],
  externalId: ['tradeid','orderid','executionid','tradeidorderid','id'],
  entryPrice: ['entryprice','buyprice','entryrate'],
  exitPrice: ['exitprice','sellprice','exitrate'],
  entryAt: ['entryat','entrydate','entrytime','entrydatetime','buydate','buytime'],
  exitAt: ['exitat','exitdate','exittime','exitdatetime','selldate','selltime'],
  direction: ['direction','positiontype','longshort'],
  planned: ['planned','wasplanned'],
  planAdherence: ['planadherence','adherence','followedplan'],
  emotion: ['emotion','state','mood'],
  notes: ['notes','note','remarks'],
  mistakeTags: ['mistaketags','mistakes','mistake','tags'],
  riskAmount: ['riskamount','plannedrisk','risk'],
};
function headerMap(headers: string[]) {
  const normalized = headers.map(norm); const map: Record<string, number> = {};
  for (const [field, aliases] of Object.entries(ALIASES)) {
    const idx = normalized.findIndex((h) => aliases.includes(h));
    if (idx >= 0) map[field] = idx;
  }
  return map;
}
function num(v: string | undefined): number {
  if (!v) return NaN;
  return Number(v.replace(/[₹,\s]/g, '').replace(/^\((.*)\)$/, '-$1'));
}
function parseDate(v: string | undefined, time?: string): Date | null {
  if (!v) return null;
  const raw = time && !/\d{1,2}:\d{2}/.test(v) ? `${v} ${time}` : v;
  const dmy = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) {
    const [, d, m, y, hh = '9', mm = '15', ss = '0'] = dmy;
    const dt = new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss));
    return Number.isNaN(dt.getTime()) ? null : dt;
  }
  const dt = new Date(raw);
  return Number.isNaN(dt.getTime()) ? null : dt;
}
function parseSegment(v: string | undefined, symbol: string): Segment {
  const s = (v ?? '').toLowerCase();
  if (s.includes('option') || /\b(ce|pe)\b/i.test(symbol)) return 'options';
  if (s.includes('future') || s.includes('fut')) return 'futures';
  if (s.includes('delivery') || s.includes('cnc') || s.includes('longterm')) return 'equity-delivery';
  return 'equity-intraday';
}
function chargesFrom(get: (f: string) => string | undefined): number {
  const total = num(get('charges'));
  if (Number.isFinite(total)) return Math.abs(total);
  const parts = ['brokerage','stt','exchangeCharges','gst','stampDuty','sebiCharges']
    .map((f) => num(get(f))).filter(Number.isFinite);
  return round2(parts.reduce((a, b) => a + Math.abs(b), 0));
}
let fallbackId = 0;
const makeId = (prefix: string) =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID() : `${prefix}-${Date.now()}-${++fallbackId}`;

export function parseJournalCsv(text: string, batchId = makeId('import')): CsvImportPreview {
  const rows = splitCsv(text.replace(/^\uFEFF/, ''));
  const errors: CsvError[] = [];
  if (rows.length < 2) {
    return { format: 'completed', brokerHint: 'Unknown', trades: [], executions: [],
      unmatched: [], errors: [{ row: 1, message: 'CSV needs a header row and at least one data row.' }], totalRows: 0 };
  }
  const headers = rows[0]; const map = headerMap(headers);
  const headerText = headers.map(norm).join(' ');
  const brokerHint = headerText.includes('tradingsymbol') || headerText.includes('tradeid')
    ? 'Zerodha-style' : headerText.includes('stockname') ? 'Groww-style'
    : headerText.includes('instrument') ? 'Upstox-style' : 'Generic';
  const completed = map.entryPrice !== undefined && map.exitPrice !== undefined;
  const trades: JournalTrade[] = []; const executions: Execution[] = [];

  for (let r = 1; r < rows.length; r++) {
    const rowNo = r + 1; const cells = rows[r];
    const get = (f: string) => (map[f] === undefined ? undefined : cells[map[f]]);
    const symbol = (get('symbol') ?? '').trim().toUpperCase();
    if (!symbol) { errors.push({ row: rowNo, message: 'Missing symbol/instrument.' }); continue; }
    const quantity = Math.abs(num(get('quantity')));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      errors.push({ row: rowNo, message: 'Quantity is missing or not positive.' }); continue;
    }
    const segment = parseSegment(get('segment'), symbol);
    if (completed) {
      const entryPrice = num(get('entryPrice')); const exitPrice = num(get('exitPrice'));
      const entryAt = parseDate(get('entryAt')); const exitAt = parseDate(get('exitAt'));
      if (![entryPrice, exitPrice].every((n) => Number.isFinite(n) && n > 0)) {
        errors.push({ row: rowNo, message: 'Entry/exit price is missing or invalid.' }); continue;
      }
      if (!entryAt || !exitAt) {
        errors.push({ row: rowNo, message: 'Entry/exit date-time is missing or unparseable.' }); continue;
      }
      if (exitAt < entryAt) { errors.push({ row: rowNo, message: 'Exit time is before entry time.' }); continue; }
      const dirRaw = (get('direction') ?? 'long').toLowerCase();
      const adherenceRaw = (get('planAdherence') ?? '').toLowerCase();
      trades.push({
        id: makeId('trade'), source: 'import', symbol, segment,
        direction: dirRaw.includes('short') || dirRaw === 'sell' ? 'short' : 'long',
        entryAt: entryAt.toISOString(), exitAt: exitAt.toISOString(),
        entryPrice, exitPrice, quantity, charges: chargesFrom(get),
        setup: get('setup')?.trim() || 'Imported',
        planned: get('planned') ? /^(yes|true|1|planned)$/i.test(get('planned')!.trim()) : null,
        planAdherence: adherenceRaw.includes('broke') || adherenceRaw === 'no' ? 'broke'
          : adherenceRaw.includes('partial') ? 'partial'
          : adherenceRaw.includes('follow') || adherenceRaw === 'yes' ? 'followed' : 'unknown',
        emotion: get('emotion')?.trim() || '', notes: get('notes')?.trim() || '',
        mistakeTags: (get('mistakeTags') ?? '').split(/[;|]/).map((s) => s.trim()).filter(Boolean),
        riskAmount: Number.isFinite(num(get('riskAmount'))) ? num(get('riskAmount')) : null,
        externalId: get('externalId')?.trim() || undefined, importBatchId: batchId,
      });
    } else {
      const sideRaw = (get('side') ?? '').toLowerCase();
      const side = sideRaw.includes('buy') || sideRaw === 'b' ? 'buy'
        : sideRaw.includes('sell') || sideRaw === 's' ? 'sell' : null;
      const price = num(get('price')); const at = parseDate(get('date'), get('time'));
      if (!side) { errors.push({ row: rowNo, message: 'Buy/sell side is missing or unrecognised.' }); continue; }
      if (!Number.isFinite(price) || price <= 0) {
        errors.push({ row: rowNo, message: 'Execution price is missing or invalid.' }); continue;
      }
      if (!at) { errors.push({ row: rowNo, message: 'Trade date/time is missing or unparseable.' }); continue; }
      executions.push({
        id: makeId('exec'), row: rowNo, symbol, segment, side,
        executedAt: at.toISOString(), price, quantity, charges: chargesFrom(get),
        externalId: get('externalId')?.trim() || undefined,
        setup: get('setup')?.trim() || undefined,
      });
    }
  }

  if (completed) {
    return { format: 'completed', brokerHint, trades, executions: [], unmatched: [],
      errors, totalRows: rows.length - 1 };
  }
  const matched = matchExecutions(executions, batchId);
  return { format: 'executions', brokerHint, trades: matched.trades, executions,
    unmatched: matched.unmatched, errors, totalRows: rows.length - 1 };
}

/* ---------------- FIFO matching ---------------- */
interface OpenLot extends Execution { remaining: number }
export function matchExecutions(executions: Execution[], batchId?: string) {
  const sorted = [...executions].sort((a, b) =>
    a.executedAt.localeCompare(b.executedAt) || a.row - b.row);
  const books = new Map<string, OpenLot[]>(); const trades: JournalTrade[] = [];
  for (const exec of sorted) {
    const key = `${exec.symbol}|${exec.segment}`;
    const book = books.get(key) ?? []; books.set(key, book);
    let remaining = exec.quantity;
    while (remaining > 0 && book.length && book[0].side !== exec.side) {
      const lot = book[0]; const qty = Math.min(remaining, lot.remaining);
      const openCharges = lot.charges * (qty / lot.quantity);
      const closeCharges = exec.charges * (qty / exec.quantity);
      trades.push({
        id: makeId('trade'), source: 'import', symbol: exec.symbol, segment: exec.segment,
        direction: lot.side === 'buy' ? 'long' : 'short',
        entryAt: lot.executedAt, exitAt: exec.executedAt,
        entryPrice: lot.price, exitPrice: exec.price, quantity: qty,
        charges: round2(openCharges + closeCharges),
        setup: lot.setup || exec.setup || 'Imported', planned: null,
        planAdherence: 'unknown', emotion: '', notes: '', mistakeTags: [],
        riskAmount: null,
        externalId: lot.externalId && exec.externalId
          ? `${lot.externalId}:${exec.externalId}:${qty}` : undefined,
        importBatchId: batchId,
      });
      lot.remaining -= qty; remaining -= qty;
      if (lot.remaining <= 0) book.shift();
    }
    if (remaining > 0) book.push({ ...exec, remaining });
  }
  const unmatched: Execution[] = [];
  for (const book of books.values())
    for (const lot of book) unmatched.push({ ...lot, quantity: lot.remaining });
  return { trades, unmatched };
}

/* ---------------- Analytics ---------------- */
const median = (xs: number[]) => {
  if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export function postLossEscalations(trades: JournalTrade[]) {
  const sorted = [...trades].sort((a, b) => a.entryAt.localeCompare(b.entryAt));
  const flagged: JournalTrade[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]; const cur = sorted[i];
    const sameDay = new Date(prev.exitAt).toDateString() === new Date(cur.entryAt).toDateString();
    const baseline = median(sorted.slice(0, i).map((t) => t.quantity));
    if (netPnl(prev) < 0 && sameDay && baseline > 0 && cur.quantity >= baseline * 1.5)
      flagged.push(cur);
  }
  return flagged;
}

export function analyzeJournal(trades: JournalTrade[], plans: PlanHistoryLike[] = []) {
  const nets = trades.map(netPnl); const wins = trades.filter((t) => netPnl(t) > 0);
  const losses = trades.filter((t) => netPnl(t) < 0);
  const grossWin = wins.reduce((a, t) => a + netPnl(t), 0);
  const grossLoss = Math.abs(losses.reduce((a, t) => a + netPnl(t), 0));
  const bySetup = new Map<string, JournalTrade[]>();
  for (const t of trades) bySetup.set(t.setup || 'Untagged', [...(bySetup.get(t.setup || 'Untagged') ?? []), t]);
  const setupStats = [...bySetup.entries()].map(([setup, ts]) => ({
    setup, trades: ts.length, netPnl: round2(ts.reduce((a, t) => a + netPnl(t), 0)),
    expectancy: round2(avg(ts.map(netPnl))),
    winRate: ts.length ? Math.round((ts.filter((t) => netPnl(t) > 0).length / ts.length) * 100) : 0,
    tradeIds: ts.map((t) => t.id),
  })).sort((a, b) => b.expectancy - a.expectancy);
  const buckets = ['Before 10', '10–11', '11–12', '12–13', '13–14', '14–15', 'After 15'];
  const timeOfDay = buckets.map((bucket, i) => {
    const ts = trades.filter((t) => {
      const h = new Date(t.exitAt).getHours();
      return i === 0 ? h < 10 : i === 6 ? h >= 15 : h === 9 + i;
    });
    return { bucket, trades: ts.length, netPnl: round2(ts.reduce((a, t) => a + netPnl(t), 0)) };
  });
  const knownAdherence = trades.filter((t) => t.planAdherence !== 'unknown');
  const escalations = postLossEscalations(trades);
  const overrides = plans.filter((p) => p.overrideReason?.trim());
  const overrideOutcomes = overrides.filter((p) => typeof p.resultPnl === 'number');
  return {
    trades: trades.length,
    netPnl: round2(nets.reduce((a, b) => a + b, 0)),
    grossPnl: round2(trades.reduce((a, t) => a + grossPnl(t), 0)),
    totalCharges: round2(trades.reduce((a, t) => a + t.charges, 0)),
    costDragPct: trades.length && Math.abs(trades.reduce((a, t) => a + grossPnl(t), 0)) > 0
      ? round2((trades.reduce((a, t) => a + t.charges, 0) /
          Math.abs(trades.reduce((a, t) => a + grossPnl(t), 0))) * 100) : 0,
    winRate: trades.length ? Math.round((wins.length / trades.length) * 100) : 0,
    expectancy: round2(avg(nets)),
    profitFactor: grossLoss > 0 ? round2(grossWin / grossLoss) : grossWin > 0 ? Infinity : 0,
    avgWinnerHoldMin: round2(avg(wins.map(holdingMinutes))),
    avgLoserHoldMin: round2(avg(losses.map(holdingMinutes))),
    planAdherencePct: knownAdherence.length
      ? Math.round((knownAdherence.filter((t) => t.planAdherence === 'followed').length /
          knownAdherence.length) * 100) : null,
    reviewedPct: trades.length
      ? Math.round((trades.filter((t) => t.review).length / trades.length) * 100) : 0,
    setupStats, timeOfDay,
    escalationCount: escalations.length,
    escalationNetPnl: round2(escalations.reduce((a, t) => a + netPnl(t), 0)),
    escalationTradeIds: escalations.map((t) => t.id),
    overrideCount: overrides.length,
    overrideOutcomeKnown: overrideOutcomes.length,
    overrideNetPnl: overrideOutcomes.length
      ? round2(overrideOutcomes.reduce((a, p) => a + (p.resultPnl ?? 0), 0)) : null,
  };
}

export function weeklyMirror(trades: JournalTrade[], now = new Date()) {
  const start = new Date(now); const day = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - day); start.setHours(0, 0, 0, 0);
  const end = new Date(start); end.setDate(end.getDate() + 7);
  const week = trades.filter((t) => {
    const x = new Date(t.exitAt); return x >= start && x < end;
  });
  const habits = new Map<string, JournalTrade[]>();
  const add = (label: string, t: JournalTrade) =>
    habits.set(label, [...(habits.get(label) ?? []), t]);
  for (const t of week) {
    for (const tag of t.mistakeTags) add(tag, t);
    if (t.planAdherence === 'broke') add('Broke the plan', t);
    if (t.planned === false) add('Unplanned trade', t);
  }
  for (const t of postLossEscalations(week)) add('Size up after a loss', t);
  const habitStats = [...habits.entries()].map(([label, ts]) => ({
    label, count: ts.length,
    netPnl: round2(ts.reduce((a, t) => a + netPnl(t), 0)),
    tradeIds: [...new Set(ts.map((t) => t.id))],
  })).sort((a, b) => a.netPnl - b.netPnl);
  const analysis = analyzeJournal(week);
  const bestSetup = analysis.setupStats.filter((s) => s.trades >= 2)[0]
    ?? analysis.setupStats[0] ?? null;
  const expensive = habitStats.find((h) => h.netPnl < 0) ?? null;
  return {
    weekStart: start.toISOString(), weekEnd: end.toISOString(),
    trades: week.length, netPnl: analysis.netPnl, expectancy: analysis.expectancy,
    winRate: analysis.winRate, reviewedPct: analysis.reviewedPct,
    mostExpensiveHabit: expensive, bestSetup,
    focus: expensive
      ? `Next week: catch “${expensive.label}” before entry — it cost ${Math.abs(expensive.netPnl)} across ${expensive.count} trade(s) this week.`
      : week.length
        ? 'Next week: review every trade within 60 seconds and keep plan adherence recorded.'
        : 'Next week: record the first planned trade and review it the same day.',
  };
}

export interface MemoryPattern {
  id: string; label: string; detail: string; evidenceCount: number; tradeIds: string[];
}
export function buildMemory(
  trades: JournalTrade[],
  profile?: { riskPerTrade?: number; dailyLossLimit?: number; maxTradesPerDay?: number; segment?: string } | null,
) {
  const analysis = analyzeJournal(trades);
  const patterns: MemoryPattern[] = [];
  if (analysis.escalationCount)
    patterns.push({ id: 'post-loss-escalation', label: 'Size up after a loss',
      detail: `${analysis.escalationCount} trade(s), net ${analysis.escalationNetPnl}.`,
      evidenceCount: analysis.escalationCount, tradeIds: analysis.escalationTradeIds });
  const broke = trades.filter((t) => t.planAdherence === 'broke');
  if (broke.length)
    patterns.push({ id: 'broke-plan', label: 'Broke the plan',
      detail: `${broke.length} trade(s), net ${round2(broke.reduce((a, t) => a + netPnl(t), 0))}.`,
      evidenceCount: broke.length, tradeIds: broke.map((t) => t.id) });
  const tagMap = new Map<string, JournalTrade[]>();
  for (const t of trades) for (const tag of t.mistakeTags)
    tagMap.set(tag, [...(tagMap.get(tag) ?? []), t]);
  for (const [tag, ts] of tagMap) if (ts.length >= 2)
    patterns.push({ id: `mistake-${tag}`, label: `Repeated mistake: ${tag}`,
      detail: `${ts.length} trade(s), net ${round2(ts.reduce((a, t) => a + netPnl(t), 0))}.`,
      evidenceCount: ts.length, tradeIds: ts.map((t) => t.id) });
  const best = analysis.setupStats.find((s) => s.trades >= 2 && s.expectancy > 0);
  if (best)
    patterns.push({ id: 'best-setup', label: `Best setup so far: ${best.setup}`,
      detail: `Expectancy ${best.expectancy} over ${best.trades} trade(s). Small samples can mislead.`,
      evidenceCount: best.trades, tradeIds: best.tradeIds });
  if (trades.length >= 3 && analysis.avgLoserHoldMin > analysis.avgWinnerHoldMin * 1.5)
    patterns.push({ id: 'hold-losers', label: 'Losers held longer than winners',
      detail: `Avg loser ${analysis.avgLoserHoldMin} min vs winner ${analysis.avgWinnerHoldMin} min.`,
      evidenceCount: trades.length, tradeIds: trades.map((t) => t.id) });
  return {
    profile: {
      riskPerTrade: profile?.riskPerTrade ?? null,
      dailyLossLimit: profile?.dailyLossLimit ?? null,
      maxTradesPerDay: profile?.maxTradesPerDay ?? null,
      segment: profile?.segment ?? null,
      baselineQuantity: trades.length ? median(trades.slice(-20).map((t) => t.quantity)) : null,
      recordedTrades: trades.length,
    },
    episodic: [...trades].sort((a, b) => b.exitAt.localeCompare(a.exitAt)).slice(0, 10)
      .map((t) => ({ id: t.id, symbol: t.symbol, exitAt: t.exitAt, netPnl: netPnl(t), setup: t.setup })),
    patterns,
  };
}

export function summarizeHotState(trades: JournalTrade[], now = new Date()) {
  const today = trades.filter((t) => new Date(t.exitAt).toDateString() === now.toDateString());
  const losses = trades.filter((t) => netPnl(t) < 0)
    .sort((a, b) => b.exitAt.localeCompare(a.exitAt));
  return {
    tradesToday: today.length,
    realizedPnlToday: round2(today.reduce((a, t) => a + netPnl(t), 0)),
    baselineQuantity: trades.length ? median(trades.slice(-20).map((t) => t.quantity)) : null,
    lastLossAt: losses[0]?.exitAt ?? null,
    recentLossCount: losses.filter((t) =>
      now.getTime() - new Date(t.exitAt).getTime() < 7 * 86400000).length,
  };
}

export function tradesToCsv(trades: JournalTrade[]): string {
  const esc = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const head = ['symbol','segment','direction','entry_at','exit_at','entry_price','exit_price',
    'quantity','charges','setup','planned','plan_adherence','emotion','mistake_tags','notes','risk_amount','net_pnl'];
  const lines = trades.map((t) => [t.symbol,t.segment,t.direction,t.entryAt,t.exitAt,t.entryPrice,
    t.exitPrice,t.quantity,t.charges,t.setup,t.planned ?? '',t.planAdherence,t.emotion,
    t.mistakeTags.join(';'),t.notes,t.riskAmount ?? '',netPnl(t)].map(esc).join(','));
  return [head.join(','), ...lines].join('\n');
}

export const SAMPLE_CSV_TEMPLATE =
`symbol,segment,direction,entry_at,exit_at,entry_price,exit_price,quantity,charges,setup,planned,plan_adherence,emotion,mistake_tags,notes,risk_amount
RELIANCE,equity-intraday,long,2026-12-15 09:30,2026-12-15 10:15,1280,1310,50,42,Breakout retest,yes,followed,calm,,Example only,1500`;

export function sampleJournalTrades(now = new Date()): JournalTrade[] {
  const weekOffset = (now.getDay() + 6) % 7; // keep sample inside current week for Weekly Mirror
  const at = (daysAgo: number, h: number, m: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - Math.min(daysAgo, weekOffset)); d.setHours(h, m, 0, 0);
    return d.toISOString();
  };
  const base = { source: 'sample' as const, segment: 'equity-intraday' as Segment,
    planned: true, emotion: 'calm', notes: 'Sample data — not your trades.', riskAmount: 1500 };
  return [
    { ...base, id: 'sample-1', symbol: 'RELIANCE', direction: 'long', entryAt: at(1, 9, 30),
      exitAt: at(1, 10, 20), entryPrice: 1280, exitPrice: 1312, quantity: 50, charges: 44,
      setup: 'Breakout retest', planAdherence: 'followed', mistakeTags: [] },
    { ...base, id: 'sample-2', symbol: 'TCS', direction: 'long', entryAt: at(1, 11, 5),
      exitAt: at(1, 13, 40), entryPrice: 4100, exitPrice: 4068, quantity: 25, charges: 61,
      setup: 'Range fade', planAdherence: 'broke', mistakeTags: ['held loser'] },
    { ...base, id: 'sample-3', symbol: 'INFY', direction: 'long', entryAt: at(1, 13, 50),
      exitAt: at(1, 14, 25), entryPrice: 1820, exitPrice: 1806, quantity: 100, charges: 58,
      setup: 'Revenge entry', planAdherence: 'broke', planned: false, emotion: 'frustrated',
      mistakeTags: ['revenge trade'] },
    { ...base, id: 'sample-4', symbol: 'HDFCBANK', direction: 'long', entryAt: at(2, 9, 45),
      exitAt: at(2, 11, 10), entryPrice: 1740, exitPrice: 1778, quantity: 40, charges: 39,
      setup: 'Breakout retest', planAdherence: 'followed', mistakeTags: [] },
    { ...base, id: 'sample-5', symbol: 'SBIN', direction: 'short', entryAt: at(3, 10, 15),
      exitAt: at(3, 11, 0), entryPrice: 812, exitPrice: 796, quantity: 60, charges: 36,
      setup: 'Breakdown retest', planAdherence: 'partial', mistakeTags: ['early exit'] },
  ];
}
