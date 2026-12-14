import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { checkTradePlan, correctedQuantityForRisk, estimateCharges } = require('../.test-build/trade-check.js');

const profile = {
  capital: 200000,
  riskPerTrade: 2000,
  dailyLossLimit: 5000,
  maxTradesPerDay: 5,
  segment: 'equity-intraday',
};
const plan = {
  symbol: 'RELIANCE.NS',
  segment: 'equity-intraday',
  direction: 'long',
  entryPrice: 1280,
  stopLossPrice: 1250,
  targetPrice: 1340,
  quantity: 100,
  reason: 'Recorded plan',
};

test('golden charges by segment at ₹1,000 × 100', () => {
  assert.equal(estimateCharges('equity-intraday', 1000, 100).total, 82.45);
  assert.equal(estimateCharges('equity-delivery', 1000, 100).total, 222.25);
  assert.equal(estimateCharges('futures', 1000, 100).total, 103.52);
  assert.equal(estimateCharges('options', 1000, 100).total, 282.11);
});

test('oversized plan returns RESIZE with corrected quantity', () => {
  const result = checkTradePlan(profile, plan);
  assert.equal(result.verdict, 'RESIZE');
  assert.equal(result.correctedQuantity, 64);
  assert.equal(result.plannedLoss, 3092.31);
  assert.equal(result.breakevenPrice, 1280.92);
});

test('inside-budget plan passes', () => {
  const result = checkTradePlan(profile, { ...plan, quantity: 10 });
  assert.equal(result.verdict, 'PASS');
  assert.equal(result.steps.length, 6);
  assert.equal(result.steps[3].status, 'pass');
});

test('daily trade budget and post-loss hot state stop the plan', () => {
  const maxed = checkTradePlan(profile, { ...plan, quantity: 10 }, { tradesToday: 5 });
  assert.equal(maxed.verdict, 'STOP');

  const hot = checkTradePlan(
    profile,
    { ...plan, quantity: 10 },
    { lastLossAt: '2026-12-15T10:00:00.000Z', now: '2026-12-15T10:10:00.000Z' },
  );
  assert.equal(hot.verdict, 'STOP');
  assert.match(hot.reasons.join(' '), /Hot-state/);

  const cooled = checkTradePlan(
    profile,
    { ...plan, quantity: 10, coolingConfirmed: true },
    { lastLossAt: '2026-12-15T10:00:00.000Z', now: '2026-12-15T10:10:00.000Z' },
  );
  assert.equal(cooled.verdict, 'PASS');
});

test('size escalation resizes toward baseline', () => {
  const result = checkTradePlan(
    { ...profile, riskPerTrade: 10000, dailyLossLimit: 20000 },
    { ...plan, quantity: 100 },
    { baselineQuantity: 40 },
  );
  assert.equal(result.verdict, 'RESIZE');
  assert.equal(result.correctedQuantity, 40);
});

test('invalid geometry and weak reward stop', () => {
  assert.equal(checkTradePlan(profile, { ...plan, stopLossPrice: 1300 }).verdict, 'STOP');
  assert.equal(checkTradePlan(profile, { ...plan, quantity: 10, targetPrice: 1290 }).verdict, 'STOP');
});

test('lot-size rounding never rounds risk upward', () => {
  assert.equal(correctedQuantityForRisk(2000, 31, 25), 50);
  assert.equal(correctedQuantityForRisk(100, 31, 25), 0);
});
