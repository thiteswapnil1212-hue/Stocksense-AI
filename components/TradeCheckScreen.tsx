'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  History,
  ShieldCheck,
  ShieldX,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  RiskProfile,
  Segment,
  TradeCheckResult,
  TradePlanInput,
} from '../lib/domain/trade-check';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '../lib/supabase/client';
import { summarizeHotState, type JournalTrade } from '../lib/domain/journal';

interface HistoryItem {
  id: string;
  createdAt: string;
  plan: TradePlanInput;
  result: TradeCheckResult;
  overrideReason?: string;
  mode: 'demo' | 'account';
}

const defaultProfile: RiskProfile = {
  capital: 200000,
  riskPerTrade: 2000,
  dailyLossLimit: 5000,
  maxTradesPerDay: 5,
  segment: 'equity-intraday',
};

const defaultPlan: TradePlanInput = {
  symbol: 'RELIANCE.NS',
  segment: 'equity-intraday',
  direction: 'long',
  entryPrice: 1280,
  stopLossPrice: 1250,
  targetPrice: 1340,
  quantity: 100,
  lotSize: 1,
  setup: 'Breakout retest',
  reason: 'Plan recorded before execution.',
  source: 'self',
  coolingConfirmed: false,
};

const money = (value: number) =>
  `₹${value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="terminal-label">{label}</span>
      <span className="mt-2 block">{children}</span>
    </label>
  );
}

const inputClass =
  'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';

export function TradeCheckScreen() {
  const [profile, setProfile] = useState<RiskProfile>(defaultProfile);
  const [plan, setPlan] = useState<TradePlanInput>(defaultPlan);
  const [tradesToday, setTradesToday] = useState(0);
  const [realizedPnlToday, setRealizedPnlToday] = useState(0);
  const [baselineQuantity, setBaselineQuantity] = useState<number | ''>('');
  const [lastLossMinutes, setLastLossMinutes] = useState<number | ''>('');
  const [result, setResult] = useState<TradeCheckResult | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [overrideReason, setOverrideReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [authState, setAuthState] = useState<'checking' | 'demo' | 'signed-out' | 'signed-in'>(
    isSupabaseConfigured ? 'checking' : 'demo',
  );
  const [userId, setUserId] = useState<string | null>(null);

  const todayPlans = useMemo(() => {
    const today = new Date().toDateString();
    return history.filter((item) => new Date(item.createdAt).toDateString() === today);
  }, [history]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isSupabaseConfigured) {
        try {
          const savedProfile = window.localStorage.getItem('stocksense-demo-risk-profile');
          const savedHistory = window.localStorage.getItem('stocksense-demo-plan-history');
          const savedJournal = window.localStorage.getItem('stocksense-demo-journal-trades');
          if (savedProfile) setProfile(JSON.parse(savedProfile) as RiskProfile);
          if (savedHistory) setHistory(JSON.parse(savedHistory) as HistoryItem[]);
          if (savedJournal) {
            const hot = summarizeHotState(JSON.parse(savedJournal) as JournalTrade[]);
            setTradesToday(hot.tradesToday);
            setRealizedPnlToday(hot.realizedPnlToday);
            if (hot.baselineQuantity) setBaselineQuantity(hot.baselineQuantity);
            if (hot.lastLossAt) {
              setLastLossMinutes(Math.max(0, Math.round(
                (Date.now() - new Date(hot.lastLossAt).getTime()) / 60000)));
            }
            if (hot.tradesToday || hot.lastLossAt) {
              setNotice('Hot-state fields prefilled from your local demo journal.');
            }
          }
        } catch {
          setNotice('Local demo data could not be read; defaults are shown.');
        }
        return;
      }

      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      const user = data.session?.user;
      if (!user) {
        setAuthState('signed-out');
        return;
      }
      setUserId(user.id);
      setAuthState('signed-in');

      const [{ data: rules }, { data: plans }] = await Promise.all([
        supabase.from('risk_rules').select('*').eq('user_id', user.id).maybeSingle(),
        supabase
          .from('trade_plans')
          .select('*')
          .eq('user_id', user.id)
          .order('checked_at', { ascending: false })
          .limit(25),
      ]);
      if (cancelled) return;
      if (rules) {
        setProfile({
          capital: Number(rules.capital_paise) / 100,
          riskPerTrade: Number(rules.risk_per_trade_paise) / 100,
          dailyLossLimit: Number(rules.daily_loss_limit_paise) / 100,
          maxTradesPerDay: Number(rules.max_trades_per_day),
          segment: rules.segment as Segment,
        });
      }
      if (plans) {
        setHistory(
          plans.map((row) => ({
            id: String(row.id),
            createdAt: String(row.checked_at),
            mode: 'account' as const,
            overrideReason: row.override_reason ?? undefined,
            plan: {
              symbol: String(row.symbol),
              segment: row.segment as Segment,
              direction: row.direction as 'long' | 'short',
              entryPrice: Number(row.entry_price),
              stopLossPrice: Number(row.stop_loss_price),
              targetPrice: Number(row.target_price),
              quantity: Number(row.quantity),
              lotSize: Number(row.lot_size),
              setup: row.setup ?? undefined,
              reason: row.reason ?? undefined,
            },
            result: {
              verdict: row.verdict,
              correctedQuantity: Number(row.corrected_quantity),
              plannedLoss: Number(row.planned_loss_paise) / 100,
              plannedProfit: Number(row.planned_profit_paise) / 100,
              grossRisk: 0,
              grossReward: 0,
              rewardRiskRatio: 0,
              riskPerUnit: 0,
              charges: {
                brokerage: 0,
                stt: 0,
                exchangeCharges: 0,
                sebiCharges: 0,
                stampDuty: 0,
                gst: 0,
                total: Number(row.estimated_charges_paise) / 100,
                version: 'stored',
                assumptions: 'Stored estimate.',
              },
              breakevenPrice: Number(row.breakeven_price),
              remainingDailyLossBudget: 0,
              reasons: [],
              warnings: [],
              explanation: 'Stored guardrail verdict.',
              steps: [],
              checkedAt: String(row.checked_at),
            } as TradeCheckResult,
          })),
        );
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function persistProfile(next: RiskProfile) {
    setProfile(next);
    if (authState === 'demo') {
      window.localStorage.setItem('stocksense-demo-risk-profile', JSON.stringify(next));
      return;
    }
    if (authState !== 'signed-in' || !userId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    const { error: saveError } = await supabase.from('risk_rules').upsert({
      user_id: userId,
      capital_paise: Math.round(next.capital * 100),
      risk_per_trade_paise: Math.round(next.riskPerTrade * 100),
      daily_loss_limit_paise: Math.round(next.dailyLossLimit * 100),
      max_trades_per_day: next.maxTradesPerDay,
      segment: next.segment,
      updated_at: new Date().toISOString(),
    });
    if (saveError) setError(`Risk profile could not be saved: ${saveError.message}`);
  }

  async function persistResult(item: HistoryItem) {
    const nextHistory = [item, ...history].slice(0, 50);
    setHistory(nextHistory);
    if (authState === 'demo') {
      window.localStorage.setItem('stocksense-demo-plan-history', JSON.stringify(nextHistory));
      return;
    }
    if (authState !== 'signed-in' || !userId) return;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: savedPlan, error: planError } = await supabase
      .from('trade_plans')
      .insert({
        user_id: userId,
        symbol: item.plan.symbol.toUpperCase(),
        segment: item.plan.segment,
        direction: item.plan.direction,
        entry_price: item.plan.entryPrice,
        stop_loss_price: item.plan.stopLossPrice,
        target_price: item.plan.targetPrice,
        quantity: item.plan.quantity,
        lot_size: item.plan.lotSize ?? 1,
        setup: item.plan.setup ?? null,
        reason: item.plan.reason ?? null,
        source: item.plan.source ?? 'self',
        verdict: item.result.verdict,
        corrected_quantity: item.result.correctedQuantity,
        planned_loss_paise: Math.round(item.result.plannedLoss * 100),
        planned_profit_paise: Math.round(item.result.plannedProfit * 100),
        estimated_charges_paise: Math.round(item.result.charges.total * 100),
        breakeven_price: item.result.breakevenPrice,
        checked_at: item.result.checkedAt,
      })
      .select('id')
      .single();
    if (planError || !savedPlan) {
      setError(`Verdict shown, but account history could not be saved: ${planError?.message ?? 'unknown error'}`);
      return;
    }

    const { data: run } = await supabase
      .from('agent_runs')
      .insert({
        user_id: userId,
        trade_plan_id: savedPlan.id,
        verdict: item.result.verdict,
        explanation: item.result.explanation,
      })
      .select('id')
      .single();
    if (run) {
      await supabase.from('agent_steps').insert(
        item.result.steps.map((step) => ({
          user_id: userId,
          agent_run_id: run.id,
          agent: step.agent,
          tool: step.tool,
          status: step.status,
          summary: step.summary,
          output: step.output,
        })),
      );
    }
    await supabase.from('audit_logs').insert({
      user_id: userId,
      action: 'trade_plan_checked',
      entity_type: 'trade_plan',
      entity_id: String(savedPlan.id),
      metadata: { verdict: item.result.verdict },
    });
  }

  async function onCheck(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/plans/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          plan,
          context: {
            tradesToday,
            realizedPnlToday,
            baselineQuantity: baselineQuantity === '' ? null : baselineQuantity,
            lastLossAt:
              lastLossMinutes === ''
                ? null
                : new Date(Date.now() - Number(lastLossMinutes) * 60000).toISOString(),
          },
        }),
      });
      const payload = (await response.json()) as TradeCheckResult & { error?: string };
      if (!response.ok) throw new Error(payload.error ?? 'Plan check failed.');
      setResult(payload);
      await persistResult({
        id: crypto.randomUUID(),
        createdAt: payload.checkedAt,
        plan,
        result: payload,
        mode: authState === 'signed-in' ? 'account' : 'demo',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Plan check failed.');
    } finally {
      setBusy(false);
    }
  }

  async function saveOverride() {
    if (!result || !overrideReason.trim()) return;
    const nextHistory = history.map((item, index) =>
      index === 0 ? { ...item, overrideReason: overrideReason.trim() } : item,
    );
    setHistory(nextHistory);
    if (authState === 'demo') {
      window.localStorage.setItem('stocksense-demo-plan-history', JSON.stringify(nextHistory));
    } else if (authState === 'signed-in' && userId && history[0]) {
      const supabase = getSupabaseBrowserClient();
      await supabase
        ?.from('trade_plans')
        .update({ override_reason: overrideReason.trim() })
        .eq('id', history[0].id)
        .eq('user_id', userId);
      await supabase?.from('audit_logs').insert({
        user_id: userId,
        action: 'guardrail_override_recorded',
        entity_type: 'trade_plan',
        entity_id: history[0].id,
        metadata: { verdict: result.verdict },
      });
    }
    setNotice('Override reason recorded. StockSense does not place or block broker orders.');
    setOverrideReason('');
  }

  if (authState === 'checking') {
    return <div className="mx-auto max-w-[1440px] px-4 py-16 text-[#a8b8aa]">Checking session…</div>;
  }

  if (authState === 'signed-out') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="terminal-label text-[#ff4d47]">Protected route</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-[#f4fbf0]">
          Sign in to use your risk desk.
        </h1>
        <p className="mt-4 text-sm leading-6 text-[#a8b8aa]">
          Supabase is configured, so account data is kept separate from the
          local demo. Sign in to load your own risk rules and plan history.
        </p>
        <Link href="/signin" className="mt-7 inline-flex bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">
          Go to sign in
        </Link>
      </div>
    );
  }

  const verdictStyle =
    result?.verdict === 'PASS'
      ? 'border-[#1ad96b] text-[#1ad96b]'
      : result?.verdict === 'RESIZE'
        ? 'border-[#e8b34b] text-[#e8b34b]'
        : 'border-[#ff4d47] text-[#ff4d47]';

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
      <section className="grid gap-8 border-b border-[#17301f] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="terminal-label">Trade Check</p>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b]">
              {authState === 'demo' ? 'Local demo mode · not account data' : 'Account mode'}
            </span>
          </div>
          <h1 className="mt-4 text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">
            Check before
            <span className="block text-[#718474]">you click.</span>
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a8b8aa]">
            StockSense checks your own plan against your recorded risk budget.
            It does not predict price, give tips, or place orders.
          </p>
        </div>
        <div className="border-l border-[#17301f] pl-5 sm:pl-7" aria-label="Today's Risk Desk">
          <p className="terminal-label">Today&apos;s Risk Desk</p>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5">
            <div><dt className="terminal-label">Risk / trade</dt><dd className="terminal-number mt-1 text-lg text-[#f4fbf0]">{money(profile.riskPerTrade)}</dd></div>
            <div><dt className="terminal-label">Daily loss limit</dt><dd className="terminal-number mt-1 text-lg text-[#ff4d47]">{money(profile.dailyLossLimit)}</dd></div>
            <div><dt className="terminal-label">Plans today</dt><dd className="terminal-number mt-1 text-lg text-[#f4fbf0]">{todayPlans.length}</dd></div>
            <div><dt className="terminal-label">Mode</dt><dd className="mt-1 text-sm text-[#1ad96b]">{authState === 'demo' ? 'Local demo' : 'Signed in'}</dd></div>
          </dl>
        </div>
      </section>

      {error ? <p role="alert" className="mt-6 border-l-2 border-[#ff4d47] bg-[#1f0a09] p-4 text-sm text-[#f0d9d7]">{error}</p> : null}
      {notice ? <p role="status" className="mt-6 border-l-2 border-[#1ad96b] bg-[#0a1f11] p-4 text-sm text-[#dce8dc]">{notice}</p> : null}

      <div className="grid gap-10 py-10 xl:grid-cols-[minmax(0,1fr)_440px]">
        <form onSubmit={onCheck} className="min-w-0 space-y-10">
          <section aria-labelledby="risk-profile-heading">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-[#1ad96b]" />
              <h2 id="risk-profile-heading" className="text-xl font-semibold text-[#f4fbf0]">Risk profile</h2>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <Field label="Capital ₹"><input className={inputClass} type="number" min="0" value={profile.capital} onChange={(e) => void persistProfile({ ...profile, capital: Number(e.target.value) })} /></Field>
              <Field label="Risk / trade ₹"><input className={inputClass} type="number" min="1" value={profile.riskPerTrade} onChange={(e) => void persistProfile({ ...profile, riskPerTrade: Number(e.target.value) })} /></Field>
              <Field label="Daily loss limit ₹"><input className={inputClass} type="number" min="1" value={profile.dailyLossLimit} onChange={(e) => void persistProfile({ ...profile, dailyLossLimit: Number(e.target.value) })} /></Field>
              <Field label="Max trades / day"><input className={inputClass} type="number" min="1" value={profile.maxTradesPerDay} onChange={(e) => void persistProfile({ ...profile, maxTradesPerDay: Number(e.target.value) })} /></Field>
              <Field label="Default segment">
                <select className={inputClass} value={profile.segment} onChange={(e) => { const segment = e.target.value as Segment; void persistProfile({ ...profile, segment }); setPlan({ ...plan, segment }); }}>
                  <option value="equity-intraday">Equity intraday</option>
                  <option value="equity-delivery">Equity delivery</option>
                  <option value="futures">Futures</option>
                  <option value="options">Options</option>
                </select>
              </Field>
            </div>
          </section>

          <section aria-labelledby="plan-heading">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1ad96b]" />
              <h2 id="plan-heading" className="text-xl font-semibold text-[#f4fbf0]">Trade plan</h2>
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Symbol"><input className={inputClass} required value={plan.symbol} onChange={(e) => setPlan({ ...plan, symbol: e.target.value.toUpperCase() })} /></Field>
              <Field label="Segment">
                <select className={inputClass} value={plan.segment} onChange={(e) => setPlan({ ...plan, segment: e.target.value as Segment })}>
                  <option value="equity-intraday">Equity intraday</option>
                  <option value="equity-delivery">Equity delivery</option>
                  <option value="futures">Futures</option>
                  <option value="options">Options</option>
                </select>
              </Field>
              <Field label="Direction">
                <select className={inputClass} value={plan.direction} onChange={(e) => setPlan({ ...plan, direction: e.target.value as 'long' | 'short' })}>
                  <option value="long">Long</option>
                  <option value="short">Short</option>
                </select>
              </Field>
              <Field label="Source">
                <select className={inputClass} value={plan.source} onChange={(e) => setPlan({ ...plan, source: e.target.value as TradePlanInput['source'] })}>
                  <option value="self">My own plan</option>
                  <option value="social">Social / finfluencer</option>
                  <option value="news">News</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Entry price"><input className={inputClass} type="number" step="0.05" min="0.01" required value={plan.entryPrice} onChange={(e) => setPlan({ ...plan, entryPrice: Number(e.target.value) })} /></Field>
              <Field label="Stop-loss"><input className={inputClass} type="number" step="0.05" min="0.01" required value={plan.stopLossPrice} onChange={(e) => setPlan({ ...plan, stopLossPrice: Number(e.target.value) })} /></Field>
              <Field label="Target"><input className={inputClass} type="number" step="0.05" min="0.01" required value={plan.targetPrice} onChange={(e) => setPlan({ ...plan, targetPrice: Number(e.target.value) })} /></Field>
              <Field label="Quantity"><input className={inputClass} type="number" min="1" required value={plan.quantity} onChange={(e) => setPlan({ ...plan, quantity: Number(e.target.value) })} /></Field>
              <Field label="Lot size"><input className={inputClass} type="number" min="1" value={plan.lotSize ?? 1} onChange={(e) => setPlan({ ...plan, lotSize: Number(e.target.value) })} /></Field>
              <Field label="Setup"><input className={inputClass} value={plan.setup ?? ''} onChange={(e) => setPlan({ ...plan, setup: e.target.value })} /></Field>
              <Field label="Trades already today"><input className={inputClass} type="number" min="0" value={tradesToday} onChange={(e) => setTradesToday(Number(e.target.value))} /></Field>
              <Field label="Realised P&L today ₹"><input className={inputClass} type="number" value={realizedPnlToday} onChange={(e) => setRealizedPnlToday(Number(e.target.value))} /></Field>
              <Field label="Baseline quantity (optional)"><input className={inputClass} type="number" min="1" value={baselineQuantity} onChange={(e) => setBaselineQuantity(e.target.value === '' ? '' : Number(e.target.value))} /></Field>
              <Field label="Minutes since last loss (optional)"><input className={inputClass} type="number" min="0" value={lastLossMinutes} onChange={(e) => setLastLossMinutes(e.target.value === '' ? '' : Number(e.target.value))} /></Field>
            </div>
            <div className="mt-4">
              <Field label="Reason / thesis">
                <textarea className={inputClass} rows={3} value={plan.reason ?? ''} onChange={(e) => setPlan({ ...plan, reason: e.target.value })} />
              </Field>
            </div>
            <label className="mt-4 flex items-start gap-3 text-sm leading-6 text-[#a8b8aa]">
              <input type="checkbox" className="mt-1 accent-[#1ad96b]" checked={Boolean(plan.coolingConfirmed)} onChange={(e) => setPlan({ ...plan, coolingConfirmed: e.target.checked })} />
              <span>Cooling checklist complete: I re-read my plan, stop-loss, quantity and daily budget after any recent loss.</span>
            </label>
            <button type="submit" disabled={busy} className="mt-6 w-full bg-[#1ad96b] px-6 py-3.5 text-sm font-semibold text-[#03130a] hover:bg-[#4be584] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">
              {busy ? 'Checking…' : 'Check this plan'}
            </button>
          </section>
        </form>

        <aside className="min-w-0 space-y-8">
          <section className="border border-[#17301f] bg-[#07140b] p-5 sm:p-6" aria-live="polite">
            <p className="terminal-label">Guardrail verdict</p>
            {result ? (
              <div>
                <div className={`mt-4 flex items-center gap-3 border-l-4 bg-[#020805] p-4 ${verdictStyle}`}>
                  {result.verdict === 'PASS' ? <CheckCircle2 className="h-7 w-7" /> : result.verdict === 'RESIZE' ? <AlertTriangle className="h-7 w-7" /> : <ShieldX className="h-7 w-7" />}
                  <div>
                    <p className="text-3xl font-semibold tracking-[-0.03em]">{result.verdict}</p>
                    <p className="text-xs text-[#a8b8aa]">Corrected quantity: {result.correctedQuantity}</p>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-6 text-[#dce8dc]">{result.explanation}</p>
                <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[#17301f] pt-5">
                  <div><dt className="terminal-label">Planned loss</dt><dd className="terminal-number mt-1 text-[#ff4d47]">{money(result.plannedLoss)}</dd></div>
                  <div><dt className="terminal-label">Planned profit</dt><dd className="terminal-number mt-1 text-[#1ad96b]">{money(result.plannedProfit)}</dd></div>
                  <div><dt className="terminal-label">Reward / risk</dt><dd className="terminal-number mt-1 text-[#f4fbf0]">{result.rewardRiskRatio.toFixed(2)}</dd></div>
                  <div><dt className="terminal-label">Breakeven</dt><dd className="terminal-number mt-1 text-[#f4fbf0]">{result.breakevenPrice}</dd></div>
                  <div><dt className="terminal-label">Est. charges</dt><dd className="terminal-number mt-1 text-[#f4fbf0]">{money(result.charges.total)}</dd></div>
                  <div><dt className="terminal-label">Budget left</dt><dd className="terminal-number mt-1 text-[#f4fbf0]">{money(result.remainingDailyLossBudget)}</dd></div>
                </dl>
                <div className="mt-5 space-y-2 text-sm leading-6">
                  {result.reasons.map((reason) => <p key={reason} className="text-[#dce8dc]">• {reason}</p>)}
                  {result.warnings.map((warning) => <p key={warning} className="text-[#e8b34b]">• {warning}</p>)}
                </div>
                <p className="mt-5 border-t border-[#17301f] pt-4 text-xs leading-5 text-[#8aa391]">
                  Charges version {result.charges.version}. {result.charges.assumptions}
                </p>
                {result.verdict !== 'PASS' ? (
                  <div className="mt-5 border-t border-[#17301f] pt-5">
                    <Field label="Override reason (recorded, not blocked)">
                      <textarea className={inputClass} rows={2} value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} />
                    </Field>
                    <button type="button" onClick={() => void saveOverride()} disabled={!overrideReason.trim()} className="mt-3 border border-[#ff4d47] px-4 py-2 text-sm font-medium text-[#ff4d47] disabled:cursor-not-allowed disabled:opacity-50">
                      Record override
                    </button>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-6 text-[#a8b8aa]">
                Enter a plan and run the check. The default example is intentionally oversized, so the first verdict should teach the resize flow.
              </p>
            )}
          </section>

          {result ? (
            <section className="border border-[#17301f] bg-[#07140b] p-5 sm:p-6">
              <p className="terminal-label">Agent audit trail</p>
              <ol className="mt-4 space-y-4">
                {result.steps.map((step) => (
                  <li key={`${step.agent}-${step.tool}`} className="border-l border-[#245233] pl-4">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#f4fbf0]">
                      {step.agent}
                      <span className={`font-mono text-[10px] uppercase tracking-[0.14em] ${step.status === 'pass' ? 'text-[#1ad96b]' : step.status === 'warn' ? 'text-[#e8b34b]' : 'text-[#ff4d47]'}`}>{step.status}</span>
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-[#718474]">{step.tool}</p>
                    <p className="mt-1 text-sm leading-6 text-[#a8b8aa]">{step.summary}</p>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <section className="border border-[#17301f] bg-[#07140b] p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-[#1ad96b]" />
              <h2 className="text-lg font-semibold text-[#f4fbf0]">Plan history</h2>
            </div>
            {history.length ? (
              <ul className="mt-4 divide-y divide-[#122619]">
                {history.slice(0, 8).map((item) => (
                  <li key={item.id} className="py-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium text-[#f4fbf0]">{item.plan.symbol} · {item.plan.quantity} qty</span>
                      <span className={item.result.verdict === 'PASS' ? 'text-[#1ad96b]' : item.result.verdict === 'RESIZE' ? 'text-[#e8b34b]' : 'text-[#ff4d47]'}>{item.result.verdict}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#8aa391]">
                      {new Date(item.createdAt).toLocaleString('en-IN')} · {item.mode === 'demo' ? 'Local demo' : 'Account'} · corrected {item.result.correctedQuantity}
                    </p>
                    {item.overrideReason ? <p className="mt-1 text-xs text-[#e8b34b]">Override: {item.overrideReason}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-sm text-[#8aa391]">No checked plans yet.</p>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
