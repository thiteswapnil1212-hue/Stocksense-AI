import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const j = require('../.test-build/journal.js');

const trade = (over = {}) => ({
  id: over.id ?? 't1', source: 'manual', symbol: 'RELIANCE', segment: 'equity-intraday',
  direction: 'long', entryAt: '2026-12-14T09:30:00', exitAt: '2026-12-14T10:30:00',
  entryPrice: 100, exitPrice: 110, quantity: 50, charges: 25, setup: 'Breakout',
  planned: true, planAdherence: 'followed', emotion: 'calm', notes: '', mistakeTags: [],
  riskAmount: 250, ...over,
});

test('net pnl, holding time and R multiple', () => {
  const t = trade();
  assert.equal(j.netPnl(t), 475);
  assert.equal(j.holdingMinutes(t), 60);
  assert.equal(j.rMultiple(t), 1.9);
  assert.equal(j.netPnl(trade({ direction: 'short', entryPrice: 110, exitPrice: 100 })), 475);
});

test('completed-trade CSV parses and reports exact failed rows', () => {
  const csv = [
    'symbol,segment,direction,entry_at,exit_at,entry_price,exit_price,quantity,charges,setup,planned,plan_adherence',
    'RELIANCE,equity-intraday,long,2026-12-14 09:30,2026-12-14 10:30,1280,1310,50,42,Breakout,yes,followed',
    ',equity-intraday,long,2026-12-14 09:30,2026-12-14 10:30,100,110,10,5,Bad,yes,followed',
    'TCS,equity-intraday,long,not-a-date,2026-12-14 10:30,4100,4120,10,20,Range,yes,followed',
  ].join('\n');
  const p = j.parseJournalCsv(csv, 'batch-1');
  assert.equal(p.format, 'completed');
  assert.equal(p.trades.length, 1);
  assert.deepEqual(p.errors.map((e) => e.row), [3, 4]);
  assert.equal(j.netPnl(p.trades[0]), 1458);
});

test('Zerodha-style executions FIFO match partial exits and shorts', () => {
  const csv = [
    'trade_id,tradingsymbol,trade_date,trade_type,quantity,price,segment',
    '1,RELIANCE,2026-12-14 09:30,buy,100,100,EQ',
    '2,RELIANCE,2026-12-14 10:00,sell,40,110,EQ',
    '3,RELIANCE,2026-12-14 11:00,sell,60,95,EQ',
    '4,TCS,2026-12-14 09:45,sell,10,4100,EQ',
    '5,TCS,2026-12-14 10:45,buy,10,4050,EQ',
    '6,INFY,2026-12-14 12:00,buy,20,1800,EQ',
  ].join('\n');
  const p = j.parseJournalCsv(csv, 'batch-2');
  assert.equal(p.format, 'executions');
  assert.equal(p.brokerHint, 'Zerodha-style');
  assert.equal(p.trades.length, 3);
  assert.deepEqual(p.trades.map((t) => j.netPnl(t)), [400, 500, -300]);
  assert.equal(p.trades[1].direction, 'short');
  assert.equal(p.unmatched.length, 1);
  assert.equal(p.unmatched[0].symbol, 'INFY');
});

test('duplicate detection by external id and tuple', () => {
  const a = trade({ externalId: 'abc' });
  const b = trade({ id: 't2', externalId: 'ABC' });
  const c = trade({ id: 't3' });
  const { fresh, duplicates } = j.markDuplicates([b, c], [a]);
  assert.equal(fresh.length, 0);
  assert.equal(duplicates.length, 2);
});

test('analytics, weekly mirror and memory patterns carry evidence', () => {
  const trades = [
    trade({ id: 'a', exitPrice: 110 }),
    trade({ id: 'b', entryAt: '2026-12-14T11:00:00', exitAt: '2026-12-14T13:00:00',
      entryPrice: 110, exitPrice: 100, planAdherence: 'broke', mistakeTags: ['held loser'] }),
    trade({ id: 'c', entryAt: '2026-12-14T13:10:00', exitAt: '2026-12-14T13:40:00',
      entryPrice: 100, exitPrice: 96, quantity: 100, planAdherence: 'broke',
      planned: false, mistakeTags: ['held loser', 'revenge trade'] }),
  ];
  const a = j.analyzeJournal(trades, [{ overrideReason: 'FOMO', result: { verdict: 'STOP' } }]);
  assert.equal(a.trades, 3);
  assert.equal(a.escalationCount, 1);
  assert.equal(a.overrideCount, 1);
  assert.equal(a.overrideNetPnl, null);
  const mirror = j.weeklyMirror(trades, new Date('2026-12-14T15:00:00'));
  assert.equal(mirror.trades, 3);
  assert.ok(mirror.mostExpensiveHabit);
  assert.ok(mirror.mostExpensiveHabit.tradeIds.length >= 1);
  const memory = j.buildMemory(trades, { riskPerTrade: 2000 });
  assert.ok(memory.patterns.some((p) => p.id === 'post-loss-escalation'));
  assert.ok(memory.patterns.some((p) => p.label.includes('held loser')));
  assert.equal(memory.profile.baselineQuantity, 50);
});

test('hot-state summary and CSV export round-trip', () => {
  const trades = [trade({ id: 'a', exitPrice: 90 })];
  const hot = j.summarizeHotState(trades, new Date('2026-12-14T15:30:00'));
  assert.equal(hot.tradesToday, 1);
  assert.equal(hot.realizedPnlToday, -525);
  assert.equal(hot.baselineQuantity, 50);
  const csv = j.tradesToCsv(trades);
  const reparsed = j.parseJournalCsv(csv, 'batch-3');
  assert.equal(reparsed.trades.length, 1);
  assert.equal(j.netPnl(reparsed.trades[0]), -525);
});

test('sample trades are labelled sample source', () => {
  const s = j.sampleJournalTrades(new Date('2026-12-15T12:00:00'));
  assert.ok(s.length >= 4);
  assert.ok(s.every((t) => t.source === 'sample'));
});
