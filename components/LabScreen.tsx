'use client';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, BellRing, FlaskConical, Waves } from 'lucide-react';
import {
  parsePriceCsv, runBacktest, runScenario, samplePriceSeries, triageAlerts,
  DEFAULT_BACKTEST, SAMPLE_ALERTS,
  type AlertEvent, type BacktestConfig, type PriceBar, type ScenarioInput, type StrategyKind,
} from '../lib/domain/lab';

const inputClass = 'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';
const money = (v: number) => `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const tone = (v: number) => v > 0 ? 'text-[#1ad96b]' : v < 0 ? 'text-[#ff4d47]' : 'text-[#a8b8aa]';
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="terminal-label">{label}</span><span className="mt-2 block">{children}</span></label>;
}
interface TrialRecord { at: string; strategy: string; params: string; inReturn: number; outReturn: number }

export function LabScreen() {
  const [bars, setBars] = useState<PriceBar[]>(() => samplePriceSeries());
  const [dataLabel, setDataLabel] = useState('SAMPLE price series (generated, not market data)');
  const [cfg, setCfg] = useState<BacktestConfig>(DEFAULT_BACKTEST);
  const [trials, setTrials] = useState<TrialRecord[]>([]);
  const [result, setResult] = useState<ReturnType<typeof runBacktest> | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scenario, setScenario] = useState<ScenarioInput>({
    positionValue: 200000, direction: 'long', gapPct: -3, ivChangePct: -20,
    optionPremiumPaid: 10000, liquidityHaircutPct: 1, marginIncreasePct: 25, currentMargin: 80000,
  });
  const [userAlerts, setUserAlerts] = useState<AlertEvent[]>([]);
  const [alertForm, setAlertForm] = useState({ symbol: '', kind: 'filing', headline: '', source: 'User-added event' });
  const [watchlist, setWatchlist] = useState('RELIANCE, TCS');
  const scenarioResult = useMemo(() => runScenario(scenario), [scenario]);
  const triage = useMemo(
    () => triageAlerts([...SAMPLE_ALERTS, ...userAlerts], watchlist.split(',').map((s) => s.trim()).filter(Boolean)),
    [userAlerts, watchlist]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('stocksense-demo-backtest-trials');
      if (saved) setTrials(JSON.parse(saved));
    } catch { /* fresh ledger */ }
  }, []);

  async function onPriceCsv(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const parsed = parsePriceCsv(await file.text());
    if (parsed.bars.length < 60) {
      setNotice(`Price CSV needs at least 60 valid bars. Got ${parsed.bars.length}. ${parsed.errors.slice(0, 3).join(' ')}`);
      return;
    }
    setBars(parsed.bars); setDataLabel(`User-imported EOD CSV: ${file.name} (${parsed.bars.length} bars)`);
    setNotice(parsed.errors.length ? `Imported with ${parsed.errors.length} failed row(s): ${parsed.errors.slice(0, 3).join(' ')}` : 'Price series imported.');
  }
  function run() {
    const r = runBacktest(bars, cfg, trials.length);
    setResult(r);
    const record: TrialRecord = {
      at: new Date().toISOString(), strategy: cfg.strategy,
      params: cfg.strategy === 'ma-crossover' ? `MA ${cfg.fast}/${cfg.slow}`
        : cfg.strategy === 'rsi-mean-reversion' ? `RSI buy ${cfg.rsiBuy} sell ${cfg.rsiSell}`
        : `Breakout ${cfg.breakoutDays}d`,
      inReturn: r.inSample.totalReturnPct, outReturn: r.outSample.totalReturnPct,
    };
    const next = [record, ...trials].slice(0, 100);
    setTrials(next);
    window.localStorage.setItem('stocksense-demo-backtest-trials', JSON.stringify(next));
  }
  function addAlert() {
    if (!alertForm.symbol.trim() || !alertForm.headline.trim()) { setNotice('Alert needs symbol and headline.'); return; }
    setUserAlerts([...userAlerts, {
      id: crypto.randomUUID(), symbol: alertForm.symbol.trim().toUpperCase(), kind: alertForm.kind,
      headline: alertForm.headline.trim(), source: alertForm.source.trim() || 'User-added event',
      publishedAt: new Date().toISOString().slice(0, 10), origin: 'user',
    }]);
    setAlertForm({ symbol: '', kind: 'filing', headline: '', source: 'User-added event' });
  }
  const numCfg = (key: keyof BacktestConfig) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setCfg({ ...cfg, [key]: Number(e.target.value) });
  const numScenario = (key: keyof ScenarioInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setScenario({ ...scenario, [key]: Number(e.target.value) });

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="border-b border-[#17301f] pb-8">
        <p className="terminal-label text-[#1ad96b]">Phase 6 · Honest lab + alerts</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">Backtests that<br /><span className="text-[#8aa391]">show their trials.</span></h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-[#a8b8aa]">
          White-box rules, India costs + slippage, 70/30 walk-forward split and a persisted trial-count ledger.
          Sample data is labelled; a pretty backtest is not an edge.
        </p>
        {notice ? <p className="mt-4 border border-[#245233] bg-[#07140b] px-4 py-3 text-sm text-[#b7e8c6]">{notice}</p> : null}
      </header>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><FlaskConical className="h-4 w-4 text-[#1ad96b]" /> Backtest ledger</p>
          <p className="mt-3 text-sm text-[#a8b8aa]">{dataLabel} · {bars.length} bars · trials already tried: <span className="font-semibold text-[#f4fbf0]">{trials.length}</span></p>
          <label className="mt-3 block cursor-pointer border border-dashed border-[#245233] bg-[#020805] px-4 py-3 text-center text-sm text-[#dce8dc]">
            Import EOD price CSV (date,close)<input type="file" accept=".csv,text/csv" className="sr-only" onChange={onPriceCsv} />
          </label>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <Field label="Strategy"><select className={inputClass} value={cfg.strategy} onChange={(e) => setCfg({ ...cfg, strategy: e.target.value as StrategyKind })}>
              <option value="ma-crossover">MA crossover</option><option value="rsi-mean-reversion">RSI mean reversion</option><option value="breakout">Breakout</option></select></Field>
            <Field label="Fast MA"><input type="number" className={inputClass} value={cfg.fast} onChange={numCfg('fast')} /></Field>
            <Field label="Slow MA"><input type="number" className={inputClass} value={cfg.slow} onChange={numCfg('slow')} /></Field>
            <Field label="RSI buy below"><input type="number" className={inputClass} value={cfg.rsiBuy} onChange={numCfg('rsiBuy')} /></Field>
            <Field label="RSI sell above"><input type="number" className={inputClass} value={cfg.rsiSell} onChange={numCfg('rsiSell')} /></Field>
            <Field label="Breakout days"><input type="number" className={inputClass} value={cfg.breakoutDays} onChange={numCfg('breakoutDays')} /></Field>
            <Field label="Capital ₹"><input type="number" className={inputClass} value={cfg.capital} onChange={numCfg('capital')} /></Field>
            <Field label="Cost % / side"><input type="number" step="0.01" className={inputClass} value={cfg.costPctPerTrade} onChange={numCfg('costPctPerTrade')} /></Field>
            <Field label="Slippage % / side"><input type="number" step="0.01" className={inputClass} value={cfg.slippagePct} onChange={numCfg('slippagePct')} /></Field>
          </div>
          <button type="button" onClick={run} className="mt-5 w-full bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Run backtest (trial #{trials.length + 1})</button>
          {result ? (
            <div className="mt-5 border border-[#245233] bg-[#020805] p-4 text-sm leading-6 text-[#a8b8aa]">
              <div className="grid gap-3 sm:grid-cols-2">
                <p>In-sample (70%): <span className={tone(result.inSample.totalReturnPct)}>{result.inSample.totalReturnPct}%</span> ·
                  {' '}{result.inSample.trades.length} trades · win {result.inSample.winRate}% · max DD {result.inSample.maxDrawdownPct}%</p>
                <p>Out-of-sample (30%): <span className={tone(result.outSample.totalReturnPct)}>{result.outSample.totalReturnPct}%</span> ·
                  {' '}{result.outSample.trades.length} trades · win {result.outSample.winRate}% · max DD {result.outSample.maxDrawdownPct}%</p>
              </div>
              <p className="mt-2">Trial count now visible forever: <span className="font-semibold text-[#f4fbf0]">{result.trialCount}</span></p>
              {result.warnings.map((w) => <p key={w} className="mt-2 flex gap-2 text-[#ffb3ae]"><AlertTriangle className="mt-1 h-4 w-4 shrink-0" />{w}</p>)}
              <p className="mt-2 text-xs text-[#718474]">{result.note}</p>
            </div>
          ) : null}
          {trials.length ? (
            <div className="mt-5">
              <p className="terminal-label">Trial ledger · cannot be hidden</p>
              <ul className="mt-2 max-h-44 space-y-1 overflow-auto text-xs leading-5 text-[#8aa391]">
                {trials.map((t, i) => <li key={`${t.at}-${i}`}>#{trials.length - i} {t.strategy} · {t.params} · in {t.inReturn}% · out {t.outReturn}% · {new Date(t.at).toLocaleString('en-IN')}</li>)}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><Waves className="h-4 w-4 text-[#ff4d47]" /> Scenario simulator</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Position value ₹"><input type="number" className={inputClass} value={scenario.positionValue} onChange={numScenario('positionValue')} /></Field>
              <Field label="Direction"><select className={inputClass} value={scenario.direction} onChange={(e) => setScenario({ ...scenario, direction: e.target.value as 'long' | 'short' })}><option value="long">Long</option><option value="short">Short</option></select></Field>
              <Field label="Gap %"><input type="number" step="0.1" className={inputClass} value={scenario.gapPct} onChange={numScenario('gapPct')} /></Field>
              <Field label="IV change %"><input type="number" className={inputClass} value={scenario.ivChangePct} onChange={numScenario('ivChangePct')} /></Field>
              <Field label="Option premium paid ₹"><input type="number" className={inputClass} value={scenario.optionPremiumPaid} onChange={numScenario('optionPremiumPaid')} /></Field>
              <Field label="Liquidity haircut %"><input type="number" step="0.1" className={inputClass} value={scenario.liquidityHaircutPct} onChange={numScenario('liquidityHaircutPct')} /></Field>
              <Field label="Current margin ₹"><input type="number" className={inputClass} value={scenario.currentMargin} onChange={numScenario('currentMargin')} /></Field>
              <Field label="Margin increase %"><input type="number" className={inputClass} value={scenario.marginIncreasePct} onChange={numScenario('marginIncreasePct')} /></Field>
            </div>
            <ul className="mt-4 space-y-1 text-sm leading-6 text-[#a8b8aa]">
              <li>Gap P&L: <span className={tone(scenarioResult.gapPnl)}>{money(scenarioResult.gapPnl)}</span></li>
              <li>IV effect: <span className={tone(scenarioResult.ivPnl)}>{money(scenarioResult.ivPnl)}</span> · liquidity cost {money(-scenarioResult.liquidityCost)}</li>
              <li>Extra margin needed: {money(scenarioResult.extraMargin)}</li>
              <li className="font-semibold text-[#f4fbf0]">Worst-case P&L: <span className={tone(scenarioResult.worstCasePnl)}>{money(scenarioResult.worstCasePnl)}</span></li>
            </ul>
            <p className="mt-2 text-xs text-[#718474]">{scenarioResult.note}</p>
          </div>

          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><BellRing className="h-4 w-4 text-[#1ad96b]" /> Material-change alerts</p>
            <Field label="Watchlist (comma separated)"><input className={`${inputClass} mt-3`} value={watchlist} onChange={(e) => setWatchlist(e.target.value)} /></Field>
            <p className="mt-3 text-xs text-[#8aa391]">{triage.alerts.length} material · {triage.duplicates} duplicate(s) merged · {triage.suppressed} noise suppressed. SAMPLE feed + your events.</p>
            <ul className="mt-3 space-y-3">
              {triage.alerts.map((a) => (
                <li key={a.id} className="border-l-2 border-[#245233] pl-3 text-sm leading-6 text-[#a8b8aa]">
                  <span className="font-semibold text-[#f4fbf0]">{a.symbol}</span> · score {a.score} · {a.headline}
                  <span className="block text-xs text-[#718474]">{a.origin.toUpperCase()} · {a.source} · {a.publishedAt} · {a.reason}</span>
                </li>
              ))}
            </ul>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <Field label="Symbol"><input className={inputClass} value={alertForm.symbol} onChange={(e) => setAlertForm({ ...alertForm, symbol: e.target.value })} /></Field>
              <Field label="Kind"><select className={inputClass} value={alertForm.kind} onChange={(e) => setAlertForm({ ...alertForm, kind: e.target.value })}>
                <option value="results">Results</option><option value="pledge">Pledge</option><option value="bulk-deal">Bulk deal</option>
                <option value="rating">Rating</option><option value="order-win">Order win</option><option value="filing">Filing</option>
                <option value="price-move">Price move</option><option value="social-buzz">Social buzz</option></select></Field>
              <Field label="Headline"><input className={inputClass} value={alertForm.headline} onChange={(e) => setAlertForm({ ...alertForm, headline: e.target.value })} /></Field>
              <Field label="Source"><input className={inputClass} value={alertForm.source} onChange={(e) => setAlertForm({ ...alertForm, source: e.target.value })} /></Field>
            </div>
            <button type="button" onClick={addAlert} className="mt-4 border border-[#245233] px-5 py-3 text-sm font-semibold text-[#dce8dc]">Add event to triage</button>
          </div>
        </div>
      </section>
    </div>
  );
}
