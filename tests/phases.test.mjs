import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const p3 = require('../.test-build/phase3.js');
const research = require('../.test-build/research.js');
const capture = require('../.test-build/capture.js');
const lab = require('../.test-build/lab.js');

const trade = (over = {}) => ({
  id: 't1', source: 'manual', symbol: 'RELIANCE', segment: 'equity-delivery',
  direction: 'long', entryAt: '2025-01-10T09:30:00', exitAt: '2026-06-10T10:30:00',
  entryPrice: 100, exitPrice: 200, quantity: 100, charges: 50, setup: 'Swing',
  planned: true, planAdherence: 'followed', emotion: 'calm', notes: '', mistakeTags: [],
  riskAmount: null, ...over,
});

test('phase3 tax buckets, quarters and CA export', () => {
  assert.equal(p3.taxBucket(trade()), 'LTCG');
  assert.equal(p3.taxBucket(trade({ exitAt: '2025-06-10T10:30:00' })), 'STCG');
  assert.equal(p3.taxBucket(trade({ segment: 'options' })), 'F&O business');
  assert.equal(p3.financialYear('2026-06-10T10:30:00'), 'FY2026-27');
  const a = p3.truePnlAutopsy([trade(), trade({ id: 't2', segment: 'options', exitPrice: 90 })]);
  assert.equal(a.trades, 2);
  assert.ok(a.bucketStats.find((b) => b.bucket === 'LTCG').estimatedTax !== null);
  assert.equal(a.bucketStats.find((b) => b.bucket === 'F&O business').estimatedTax, null);
  assert.ok(p3.caExportCsv([trade()]).includes('LTCG'));
});

test('phase3 expiry guardrail stops over-budget lottery', () => {
  const r = p3.expiryGuardrail({
    underlying: 'NIFTY', spot: 25000, strike: 26000, optionType: 'CE', premium: 20,
    bid: 17, ask: 23, lotSize: 50, lots: 4, daysToExpiry: 0, expiryBudget: 5000,
    premiumDecayedThisExpiry: 3000, ivPct: 35, gapPct: -2,
  });
  assert.equal(r.verdict, 'STOP');
  assert.ok(r.spreadPct > 8);
  assert.ok(r.warnings.some((w) => w.includes('lottery')));
});

test('phase4 research cites sample filings and abstains without evidence', () => {
  const hit = research.searchFilings(research.SAMPLE_FILINGS, 'promoter pledged shares');
  assert.equal(hit.abstained, false);
  assert.ok(hit.citations[0].source.includes('SAMPLE'));
  const miss = research.searchFilings(research.SAMPLE_FILINGS, 'quantum banana spaceship');
  assert.equal(miss.abstained, true);
  const asOf = research.searchFilings(research.SAMPLE_FILINGS, 'order book banking', { asOf: '2026-09-01' });
  assert.equal(asOf.abstained, true);
});

test('phase4 portfolio xray concentration and overlap warnings', () => {
  const x = research.portfolioXray(research.SAMPLE_HOLDINGS);
  assert.ok(x.total > 0);
  assert.ok(x.warnings.some((w) => w.includes('overlap')));
  assert.ok(x.sectors.length >= 3);
});

test('phase5 hinglish plan and journal parsing', () => {
  const p = capture.parseHinglishPlan('RELIANCE buy karna hai 1280 par, SL 1250, target 1340, 50 quantity');
  assert.equal(p.symbol, 'RELIANCE');
  assert.equal(p.direction, 'long');
  assert.equal(p.entryPrice, 1280);
  assert.equal(p.stopLossPrice, 1250);
  assert.equal(p.targetPrice, 1340);
  assert.equal(p.quantity, 50);
  const j = capture.parseHinglishJournal('INFY me loss ke baad revenge trade liya, gussa tha. Lesson: cooling timer follow karna hai');
  assert.equal(j.emotion, 'frustrated');
  assert.ok(j.mistakeTags.includes('revenge trade'));
  assert.ok(j.lesson.includes('cooling'));
});

test('phase6 backtest walk-forward, trial ledger and warnings', () => {
  const bars = lab.samplePriceSeries(260, 7);
  const r = lab.runBacktest(bars, lab.DEFAULT_BACKTEST, 24);
  assert.equal(r.trialCount, 25);
  assert.ok(r.warnings.some((w) => w.includes('overfit')));
  assert.ok(r.inSample.finalEquity > 0);
  const parsed = lab.parsePriceCsv('date,close\n2026-01-01,100\nbad,xyz\n2026-01-02,101');
  assert.equal(parsed.bars.length, 2);
  assert.equal(parsed.errors.length, 1);
});

test('phase6 scenario and alert triage dedup/suppression', () => {
  const s = lab.runScenario({
    positionValue: 200000, direction: 'long', gapPct: -3, ivChangePct: -20,
    optionPremiumPaid: 10000, liquidityHaircutPct: 1, marginIncreasePct: 25, currentMargin: 80000,
  });
  assert.equal(s.gapPnl, -6000);
  assert.equal(s.extraMargin, 20000);
  const triage = lab.triageAlerts(lab.SAMPLE_ALERTS, ['RELIANCE']);
  assert.equal(triage.duplicates, 1);
  assert.ok(triage.suppressed >= 2);
  assert.ok(triage.alerts.every((a) => a.score >= 50));
});
