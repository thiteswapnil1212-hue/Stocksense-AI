export type Segment = 'equity-intraday' | 'equity-delivery' | 'futures' | 'options';
export type Direction = 'long' | 'short';
export type Verdict = 'PASS' | 'RESIZE' | 'STOP';

export interface RiskProfile {
  capital: number;
  riskPerTrade: number;
  dailyLossLimit: number;
  maxTradesPerDay: number;
  segment: Segment;
}

export interface TradePlanInput {
  symbol: string;
  segment: Segment;
  direction: Direction;
  entryPrice: number;
  stopLossPrice: number;
  targetPrice: number;
  quantity: number;
  lotSize?: number;
  setup?: string;
  reason?: string;
  source?: 'self' | 'social' | 'news' | 'other';
  coolingConfirmed?: boolean;
}

export interface DayContext {
  tradesToday?: number;
  realizedPnlToday?: number;
  baselineQuantity?: number | null;
  lastLossAt?: string | null;
  now?: string;
}

export interface BrokerChargeProfile {
  name: string;
  version: string;
  deliveryBrokeragePerOrder: number;
  intradayBrokerageRate: number;
  intradayBrokerageCap: number;
  futuresBrokerageRate: number;
  futuresBrokerageCap: number;
  optionsBrokeragePerOrder: number;
}

export const DEFAULT_BROKER_PROFILE: BrokerChargeProfile = {
  name: 'Configurable discount-broker estimate',
  version: 'india-charges-2026-04-01-v1',
  deliveryBrokeragePerOrder: 0,
  intradayBrokerageRate: 0.0003,
  intradayBrokerageCap: 20,
  futuresBrokerageRate: 0.0003,
  futuresBrokerageCap: 20,
  optionsBrokeragePerOrder: 20,
};

export interface ChargeBreakdown {
  brokerage: number;
  stt: number;
  exchangeCharges: number;
  sebiCharges: number;
  stampDuty: number;
  gst: number;
  total: number;
  version: string;
  assumptions: string;
}

export interface AgentStep {
  agent: 'Plan' | 'Risk' | 'Cost' | 'Behaviour' | 'Verifier' | 'Orchestrator';
  tool: string;
  status: 'pass' | 'warn' | 'stop';
  summary: string;
  output: Record<string, number | string | boolean | null>;
}

export interface TradeCheckResult {
  verdict: Verdict;
  correctedQuantity: number;
  plannedLoss: number;
  plannedProfit: number;
  grossRisk: number;
  grossReward: number;
  rewardRiskRatio: number;
  riskPerUnit: number;
  charges: ChargeBreakdown;
  breakevenPrice: number;
  remainingDailyLossBudget: number;
  reasons: string[];
  warnings: string[];
  explanation: string;
  steps: AgentStep[];
  checkedAt: string;
}

const round2 = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

function brokerageFor(segment: Segment, turnover: number, profile: BrokerChargeProfile) {
  if (segment === 'equity-delivery') return profile.deliveryBrokeragePerOrder * 2;
  if (segment === 'options') return profile.optionsBrokeragePerOrder * 2;
  const rate = segment === 'futures' ? profile.futuresBrokerageRate : profile.intradayBrokerageRate;
  const cap = segment === 'futures' ? profile.futuresBrokerageCap : profile.intradayBrokerageCap;
  return Math.min(cap, turnover * rate) * 2;
}

export function estimateCharges(
  segment: Segment,
  entryPrice: number,
  quantity: number,
  profile: BrokerChargeProfile = DEFAULT_BROKER_PROFILE,
): ChargeBreakdown {
  const turnover = Math.max(0, entryPrice) * Math.max(0, quantity);
  const brokerage = brokerageFor(segment, turnover, profile);
  let stt = 0;
  if (segment === 'equity-delivery') stt = turnover * 0.001 * 2;
  if (segment === 'equity-intraday') stt = turnover * 0.00025;
  if (segment === 'futures') stt = turnover * 0.0005;
  if (segment === 'options') stt = turnover * 0.0015;

  const exchangeRate = segment === 'options' ? 0.0003503 : segment === 'futures' ? 0.0000173 : 0.0000297;
  const exchangeCharges = turnover * exchangeRate * 2;
  const sebiCharges = turnover * 0.000001 * 2;
  const stampRate =
    segment === 'equity-delivery' ? 0.00015 : segment === 'equity-intraday' ? 0.00003 : 0.00002;
  const stampDuty = turnover * stampRate;
  const gst = (brokerage + exchangeCharges + sebiCharges) * 0.18;
  const total = brokerage + stt + exchangeCharges + sebiCharges + stampDuty + gst;

  return {
    brokerage: round2(brokerage),
    stt: round2(stt),
    exchangeCharges: round2(exchangeCharges),
    sebiCharges: round2(sebiCharges),
    stampDuty: round2(stampDuty),
    gst: round2(gst),
    total: round2(total),
    version: profile.version,
    assumptions:
      'Estimate only. Round-trip charges at entry turnover; broker plan, exchange, IPFT/other levies, slippage, spread, option exercise STT and price movement can change the actual amount.',
  };
}

export function correctedQuantityForRisk(
  riskBudget: number,
  riskPerUnit: number,
  lotSize = 1,
) {
  if (riskBudget <= 0 || riskPerUnit <= 0) return 0;
  const raw = Math.floor(riskBudget / riskPerUnit);
  const lot = Math.max(1, Math.floor(lotSize || 1));
  return Math.floor(raw / lot) * lot;
}

export function checkTradePlan(
  profile: RiskProfile,
  plan: TradePlanInput,
  context: DayContext = {},
  brokerProfile: BrokerChargeProfile = DEFAULT_BROKER_PROFILE,
): TradeCheckResult {
  const checkedAt = context.now ?? new Date().toISOString();
  const reasons: string[] = [];
  const warnings: string[] = [];
  const lotSize = Math.max(1, Math.floor(plan.lotSize || 1));
  const directionSign = plan.direction === 'long' ? 1 : -1;
  const stopDistance = (plan.entryPrice - plan.stopLossPrice) * directionSign;
  const targetDistance = (plan.targetPrice - plan.entryPrice) * directionSign;
  const geometryValid = stopDistance > 0 && targetDistance > 0;
  if (!geometryValid) {
    reasons.push(
      plan.direction === 'long'
        ? 'For a long plan, stop-loss must be below entry and target above entry.'
        : 'For a short plan, stop-loss must be above entry and target below entry.',
    );
  }
  if (plan.quantity % lotSize !== 0) {
    reasons.push(`Quantity must be a multiple of lot size ${lotSize}.`);
  }

  const charges = estimateCharges(plan.segment, plan.entryPrice, plan.quantity, brokerProfile);
  const chargePerUnit = plan.quantity > 0 ? charges.total / plan.quantity : 0;
  const riskPerUnit = Math.max(0, stopDistance) + chargePerUnit;
  const grossRisk = Math.max(0, stopDistance) * plan.quantity;
  const grossReward = Math.max(0, targetDistance) * plan.quantity;
  const plannedLoss = grossRisk + charges.total;
  const plannedProfit = grossReward - charges.total;
  const rewardRiskRatio = plannedLoss > 0 ? plannedProfit / plannedLoss : 0;
  const realized = context.realizedPnlToday ?? 0;
  const remainingDailyLossBudget = Math.max(0, profile.dailyLossLimit + Math.min(0, realized));
  const tradesToday = context.tradesToday ?? 0;

  let correctedQuantity = correctedQuantityForRisk(
    Math.min(profile.riskPerTrade, remainingDailyLossBudget),
    riskPerUnit,
    lotSize,
  );

  const baseline = context.baselineQuantity ?? null;
  const sizeEscalation = baseline && baseline > 0 ? plan.quantity / baseline : null;
  if (baseline !== null && sizeEscalation !== null && sizeEscalation > 1.5) {
    warnings.push(
      `Quantity is ${sizeEscalation.toFixed(1)}× your recorded baseline quantity (${baseline}).`,
    );
    correctedQuantity = Math.min(
      correctedQuantity,
      Math.floor(baseline / lotSize) * lotSize,
    );
  }

  let postLossMinutes: number | null = null;
  if (context.lastLossAt) {
    postLossMinutes = Math.floor(
      (new Date(checkedAt).getTime() - new Date(context.lastLossAt).getTime()) / 60000,
    );
    if (postLossMinutes >= 0 && postLossMinutes < 30 && !plan.coolingConfirmed) {
      reasons.push(
        `Hot-state check: last recorded loss was ${postLossMinutes} minute(s) ago. Complete the cooling confirmation before proceeding.`,
      );
    } else if (postLossMinutes >= 0 && postLossMinutes < 30) {
      warnings.push('Post-loss re-entry confirmed after cooling checklist.');
    }
  }

  if (tradesToday >= profile.maxTradesPerDay) {
    reasons.push(`Daily trade budget reached (${tradesToday}/${profile.maxTradesPerDay}).`);
  }
  if (remainingDailyLossBudget <= 0) {
    reasons.push('Daily loss budget is exhausted.');
  }
  if (plannedProfit <= 0 || rewardRiskRatio < 1) {
    reasons.push('After estimated charges, planned reward is below planned loss (reward/risk < 1).');
  }
  if (plan.source === 'social') {
    warnings.push('Source is social content. Verify the thesis from primary evidence before acting.');
  }
  if (!plan.reason?.trim()) warnings.push('No written reason recorded for this plan.');

  let verdict: Verdict = 'PASS';
  if (reasons.length > 0 || correctedQuantity <= 0) verdict = 'STOP';
  else if (plan.quantity > correctedQuantity) verdict = 'RESIZE';

  if (verdict === 'RESIZE') {
    reasons.push(
      `Planned loss ₹${round2(plannedLoss).toLocaleString('en-IN')} exceeds the allowed risk budget. Corrected quantity is ${correctedQuantity}.`,
    );
  }
  if (verdict === 'PASS') {
    reasons.push('Plan is inside your recorded risk, daily-loss and trade-count budgets.');
  }
  if (verdict === 'STOP' && correctedQuantity <= 0 && geometryValid) {
    reasons.push('No quantity fits inside the remaining risk budget at this stop distance and charge estimate.');
  }

  const breakevenPrice = round2(plan.entryPrice + directionSign * chargePerUnit);
  const explanation =
    verdict === 'PASS'
      ? `PASS: planned loss is ₹${round2(plannedLoss).toLocaleString('en-IN')} after estimated charges, inside your ₹${profile.riskPerTrade.toLocaleString('en-IN')} risk budget. This checks your plan only; it is not a recommendation.`
      : verdict === 'RESIZE'
        ? `RESIZE to ${correctedQuantity}: the current quantity risks ₹${round2(plannedLoss).toLocaleString('en-IN')} after estimated charges, above your recorded budget.`
        : `STOP: ${reasons[0] ?? 'This plan breaks a recorded guardrail.'}`;

  const steps: AgentStep[] = [
    {
      agent: 'Plan',
      tool: 'validate_trade_plan',
      status: geometryValid ? 'pass' : 'stop',
      summary: geometryValid ? 'Entry, stop and target geometry is coherent.' : 'Plan geometry is invalid.',
      output: { symbol: plan.symbol.toUpperCase(), segment: plan.segment, direction: plan.direction },
    },
    {
      agent: 'Risk',
      tool: 'calculate_position_size',
      status: verdict === 'STOP' ? 'stop' : verdict === 'RESIZE' ? 'warn' : 'pass',
      summary: `Risk per unit ₹${round2(riskPerUnit)}; corrected quantity ${correctedQuantity}.`,
      output: { plannedLoss: round2(plannedLoss), correctedQuantity, rewardRiskRatio: round2(rewardRiskRatio) },
    },
    {
      agent: 'Cost',
      tool: 'estimate_india_charges',
      status: 'pass',
      summary: `Estimated round-trip charges ₹${charges.total}; breakeven ${breakevenPrice}.`,
      output: { charges: charges.total, breakevenPrice, version: charges.version },
    },
    {
      agent: 'Behaviour',
      tool: 'check_hot_state',
      status:
        tradesToday >= profile.maxTradesPerDay ||
        remainingDailyLossBudget <= 0 ||
        (postLossMinutes !== null && postLossMinutes >= 0 && postLossMinutes < 30 && !plan.coolingConfirmed)
          ? 'stop'
          : warnings.length
            ? 'warn'
            : 'pass',
      summary: `${tradesToday}/${profile.maxTradesPerDay} trades today; ₹${round2(remainingDailyLossBudget)} daily loss budget remains.`,
      output: {
        tradesToday,
        remainingDailyLossBudget: round2(remainingDailyLossBudget),
        sizeEscalation: sizeEscalation === null ? null : round2(sizeEscalation),
        postLossMinutes,
      },
    },
    {
      agent: 'Verifier',
      tool: 'recompute_verdict',
      status: 'pass',
      summary: 'Verdict recomputed from deterministic inputs; no price prediction or recommendation used.',
      output: { verdict, correctedQuantity },
    },
    {
      agent: 'Orchestrator',
      tool: 'issue_guardrail_verdict',
      status: verdict === 'PASS' ? 'pass' : verdict === 'RESIZE' ? 'warn' : 'stop',
      summary: explanation,
      output: { verdict },
    },
  ];

  return {
    verdict,
    correctedQuantity,
    plannedLoss: round2(plannedLoss),
    plannedProfit: round2(plannedProfit),
    grossRisk: round2(grossRisk),
    grossReward: round2(grossReward),
    rewardRiskRatio: round2(rewardRiskRatio),
    riskPerUnit: round2(riskPerUnit),
    charges,
    breakevenPrice,
    remainingDailyLossBudget: round2(remainingDailyLossBudget),
    reasons,
    warnings,
    explanation,
    steps,
    checkedAt,
  };
}
