'use client';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, ReceiptIndianRupee, Timer } from 'lucide-react';
import { sampleJournalTrades, type JournalTrade } from '../lib/domain/journal';
import { caExportCsv, expiryGuardrail, truePnlAutopsy, DEFAULT_TAX_RATES, type ExpiryInput } from '../lib/domain/phase3';

const inputClass = 'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';
const money = (v: number) => `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const tone = (v: number) => v > 0 ? 'text-[#1ad96b]' : v < 0 ? 'text-[#ff4d47]' : 'text-[#a8b8aa]';
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="terminal-label">{label}</span><span className="mt-2 block">{children}</span></label>;
}

export function AutopsyScreen() {
  const [dataset, setDataset] = useState<'mine' | 'sample'>('sample');
  const [mine, setMine] = useState<JournalTrade[]>([]);
  const [rates, setRates] = useState(DEFAULT_TAX_RATES);
  const [expiry, setExpiry] = useState<ExpiryInput>({
    underlying: 'NIFTY', spot: 25000, strike: 25500, optionType: 'CE', premium: 42,
    bid: 40, ask: 44, lotSize: 50, lots: 1, daysToExpiry: 1,
    expiryBudget: 5000, premiumDecayedThisExpiry: 1200, ivPct: 28, gapPct: -2,
  });
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('stocksense-demo-journal-trades');
      if (saved) { const parsed = JSON.parse(saved) as JournalTrade[]; setMine(parsed); if (parsed.length) setDataset('mine'); }
    } catch { /* sample remains */ }
  }, []);
  const trades = dataset === 'sample' ? sampleJournalTrades() : mine;
  const report = useMemo(() => truePnlAutopsy(trades, rates), [trades, rates]);
  const guard = useMemo(() => expiryGuardrail(expiry), [expiry]);
  const num = (key: keyof ExpiryInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setExpiry({ ...expiry, [key]: Number(e.target.value) });
  function exportCa() {
    const url = URL.createObjectURL(new Blob([caExportCsv(trades)], { type: 'text/csv' }));
    const a = document.createElement('a'); a.href = url; a.download = 'stocksense-ca-export.csv'; a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="grid gap-6 border-b border-[#17301f] pb-8 lg:grid-cols-[1fr_360px]">
        <div>
          <p className="terminal-label text-[#1ad96b]">Phase 3 · True-P&L autopsy</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">Where did<br /><span className="text-[#8aa391]">the money leak?</span></h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-[#a8b8aa]">Cross-broker journal ledger after charges, educational tax buckets, advance-tax quarters and a CA-ready export. Not tax advice.</p>
        </div>
        <div className="terminal-panel p-5">
          <p className="terminal-label">Dataset</p>
          <div className="mt-3 grid grid-cols-2 border border-[#245233]">
            {(['mine', 'sample'] as const).map((d) => (
              <button key={d} type="button" aria-pressed={dataset === d} onClick={() => setDataset(d)}
                className={`px-3 py-2.5 text-sm font-semibold ${dataset === d ? 'bg-[#1ad96b] text-[#03130a]' : 'bg-[#020805] text-[#a8b8aa]'}`}>
                {d === 'mine' ? `My journal (${mine.length})` : 'Sample data'}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-[#8aa391]">{dataset === 'sample' ? 'SAMPLE ONLY — not your trades.' : 'Local demo journal from this browser. Import more in Journal.'}</p>
          <button type="button" onClick={exportCa} className="mt-4 inline-flex items-center gap-2 border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc]"><Download className="h-4 w-4" /> CA-ready CSV</button>
        </div>
      </header>

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[['Gross P&L', report.grossPnl], ['Total charges', -report.totalCharges], ['True net P&L', report.netPnl]].map(([label, value]) => (
          <div key={label as string} className="terminal-panel p-4"><p className="terminal-label">{label}</p>
            <p className={`terminal-number mt-2 text-2xl font-semibold ${tone(value as number)}`}>{money(value as number)}</p>
            <p className="mt-1 text-xs text-[#8aa391]">{report.trades} completed trade(s)</p></div>
        ))}
        <div className="terminal-panel p-4"><p className="terminal-label">Charge buckets · estimated split</p>
          <ul className="mt-2 space-y-1 text-xs leading-5 text-[#a8b8aa]">
            <li>Brokerage {money(report.chargeBuckets.brokerage)} · STT {money(report.chargeBuckets.stt)}</li>
            <li>Exchange/SEBI {money(report.chargeBuckets.exchangeAndSebi)} · Stamp {money(report.chargeBuckets.stampDuty)} · GST {money(report.chargeBuckets.gst)}</li>
          </ul></div>
      </section>
      <p className="mt-3 text-xs text-[#718474]">{report.chargeBuckets.note}</p>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><ReceiptIndianRupee className="h-4 w-4 text-[#1ad96b]" /> Tax buckets · educational</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <Field label="STCG %"><input type="number" className={inputClass} value={rates.stcgPct} onChange={(e) => setRates({ ...rates, stcgPct: Number(e.target.value) })} /></Field>
            <Field label="LTCG %"><input type="number" className={inputClass} value={rates.ltcgPct} onChange={(e) => setRates({ ...rates, ltcgPct: Number(e.target.value) })} /></Field>
            <Field label="LTCG exemption ₹"><input type="number" className={inputClass} value={rates.ltcgExemption} onChange={(e) => setRates({ ...rates, ltcgExemption: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
            <thead className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#718474]"><tr><th className="py-2 pr-3">Bucket</th><th className="py-2 pr-3">Trades</th><th className="py-2 pr-3">Net</th><th className="py-2 pr-3">Taxable</th><th className="py-2">Est. tax</th></tr></thead>
            <tbody>{report.bucketStats.map((b) => (
              <tr key={b.bucket} className="border-t border-[#17301f] text-[#dce8dc]">
                <td className="py-2.5 pr-3">{b.bucket}</td><td className="py-2.5 pr-3">{b.trades}</td>
                <td className={`py-2.5 pr-3 ${tone(b.netPnl)}`}>{money(b.netPnl)}</td>
                <td className="py-2.5 pr-3">{money(b.taxable)}</td>
                <td className="py-2.5">{b.estimatedTax === null ? 'Slab-dependent' : money(b.estimatedTax)}</td></tr>
            ))}</tbody></table></div>
          <p className="mt-3 text-xs leading-5 text-[#718474]">{report.disclaimer}</p>
        </div>
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label">Advance-tax quarters · symbol leakage</p>
          <ul className="mt-4 space-y-2 text-sm text-[#a8b8aa]">
            {report.quarters.map((q) => <li key={q.quarter} className="flex justify-between gap-3 border-b border-[#17301f] pb-2"><span>{q.quarter} · {q.trades} trade(s)</span><span className={tone(q.netPnl)}>{money(q.netPnl)}</span></li>)}
            {!report.quarters.length ? <li>No trades in this dataset.</li> : null}
          </ul>
          <p className="terminal-label mt-6">Worst symbols after charges</p>
          <ul className="mt-3 space-y-2 text-sm text-[#a8b8aa]">
            {report.symbols.slice(0, 5).map((s) => <li key={s.symbol} className="flex justify-between gap-3"><span>{s.symbol} · {s.trades} trade(s) · charges {money(s.charges)}</span><span className={tone(s.netPnl)}>{money(s.netPnl)}</span></li>)}
          </ul>
        </div>
      </section>

      <section className="mt-6 terminal-panel p-5 sm:p-6">
        <p className="terminal-label flex items-center gap-2"><Timer className="h-4 w-4 text-[#ff4d47]" /> Expiry-lottery guardrail</p>
        <div className="mt-5 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Underlying"><input className={inputClass} value={expiry.underlying} onChange={(e) => setExpiry({ ...expiry, underlying: e.target.value })} /></Field>
            <Field label="Spot"><input type="number" className={inputClass} value={expiry.spot} onChange={num('spot')} /></Field>
            <Field label="Strike"><input type="number" className={inputClass} value={expiry.strike} onChange={num('strike')} /></Field>
            <Field label="Type"><select className={inputClass} value={expiry.optionType} onChange={(e) => setExpiry({ ...expiry, optionType: e.target.value as 'CE' | 'PE' })}><option>CE</option><option>PE</option></select></Field>
            <Field label="Premium"><input type="number" className={inputClass} value={expiry.premium} onChange={num('premium')} /></Field>
            <Field label="Bid / Ask"><span className="grid grid-cols-2 gap-2"><input type="number" className={inputClass} value={expiry.bid} onChange={num('bid')} /><input type="number" className={inputClass} value={expiry.ask} onChange={num('ask')} /></span></Field>
            <Field label="Lot size"><input type="number" className={inputClass} value={expiry.lotSize} onChange={num('lotSize')} /></Field>
            <Field label="Lots"><input type="number" className={inputClass} value={expiry.lots} onChange={num('lots')} /></Field>
            <Field label="Days to expiry"><input type="number" className={inputClass} value={expiry.daysToExpiry} onChange={num('daysToExpiry')} /></Field>
            <Field label="Per-expiry budget ₹"><input type="number" className={inputClass} value={expiry.expiryBudget} onChange={num('expiryBudget')} /></Field>
            <Field label="Decayed this expiry ₹"><input type="number" className={inputClass} value={expiry.premiumDecayedThisExpiry} onChange={num('premiumDecayedThisExpiry')} /></Field>
            <Field label="IV % / adverse gap %"><span className="grid grid-cols-2 gap-2"><input type="number" className={inputClass} value={expiry.ivPct} onChange={num('ivPct')} /><input type="number" className={inputClass} value={expiry.gapPct} onChange={num('gapPct')} /></span></Field>
          </div>
          <div className="border border-[#245233] bg-[#020805] p-5">
            <p className={`text-2xl font-semibold ${guard.verdict === 'STOP' ? 'text-[#ff4d47]' : guard.verdict === 'CAUTION' ? 'text-[#ffb3ae]' : 'text-[#1ad96b]'}`}>{guard.verdict}</p>
            <ul className="mt-4 space-y-2 text-sm leading-6 text-[#a8b8aa]">
              <li>Premium paid: {money(guard.premiumPaid)} · budget used {guard.budgetUsedPct}%</li>
              <li>Spread: {guard.spreadPct}% of premium · OTM distance {guard.otmDistancePct}%</li>
              <li>Breakeven {guard.breakeven} · required move {guard.requiredMovePct}%</li>
              <li>Gap/IV scenario loss estimate: {money(-guard.scenarioLoss)}</li>
            </ul>
            {guard.warnings.map((w) => <p key={w} className="mt-3 flex gap-2 text-sm leading-6 text-[#ffb3ae]"><AlertTriangle className="mt-1 h-4 w-4 shrink-0" />{w}</p>)}
            <p className="mt-3 text-xs text-[#718474]">{guard.note}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
