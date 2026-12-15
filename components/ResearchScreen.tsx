'use client';
import { useEffect, useMemo, useState } from 'react';
import { BookOpenText, Network, PieChart, Plus, Search } from 'lucide-react';
import {
  extractEntities, portfolioXray, sampleKnowledgeGraph, searchFilings,
  SAMPLE_FILINGS, SAMPLE_HOLDINGS, type FilingDocument, type Holding,
} from '../lib/domain/research';

const inputClass = 'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';
const money = (v: number) => `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="terminal-label">{label}</span><span className="mt-2 block">{children}</span></label>;
}

export function ResearchScreen() {
  const [userDocs, setUserDocs] = useState<FilingDocument[]>([]);
  const [question, setQuestion] = useState('What did management say about margins and capital expenditure?');
  const [asOf, setAsOf] = useState('');
  const [company, setCompany] = useState('');
  const [result, setResult] = useState<ReturnType<typeof searchFilings> | null>(null);
  const [docForm, setDocForm] = useState({ title: '', company: '', source: 'User-added document', publishedAt: '', text: '' });
  const [holdings, setHoldings] = useState<Holding[]>(SAMPLE_HOLDINGS);
  const [holdingForm, setHoldingForm] = useState({ symbol: '', sector: '', quantity: '', avgPrice: '', currentPrice: '', fundOverlapPct: '' });
  const [targetEquity, setTargetEquity] = useState(70);
  const [notice, setNotice] = useState<string | null>(null);
  const docs = useMemo(() => [...SAMPLE_FILINGS, ...userDocs], [userDocs]);
  const xray = useMemo(() => portfolioXray(holdings, targetEquity), [holdings, targetEquity]);
  const entities = useMemo(() => extractEntities(docs.map((d) => d.text).join(' ')), [docs]);

  useEffect(() => {
    try {
      const savedDocs = window.localStorage.getItem('stocksense-demo-user-documents');
      const savedHoldings = window.localStorage.getItem('stocksense-demo-holdings');
      if (savedDocs) setUserDocs(JSON.parse(savedDocs));
      if (savedHoldings) setHoldings(JSON.parse(savedHoldings));
    } catch { /* sample defaults */ }
  }, []);

  function ask() {
    setResult(searchFilings(docs, question, {
      asOf: asOf || undefined, company: company.trim() || undefined,
    }));
  }
  function addDocument() {
    if (!docForm.title.trim() || !docForm.company.trim() || !docForm.publishedAt || docForm.text.trim().length < 40) {
      setNotice('Document needs title, company, publish date and at least 40 characters of text.');
      return;
    }
    const doc: FilingDocument = {
      id: crypto.randomUUID(), title: docForm.title.trim(), company: docForm.company.trim().toUpperCase(),
      source: docForm.source.trim() || 'User-added document', publishedAt: docForm.publishedAt,
      text: docForm.text.trim(), origin: 'user',
    };
    const next = [...userDocs, doc]; setUserDocs(next);
    window.localStorage.setItem('stocksense-demo-user-documents', JSON.stringify(next));
    setDocForm({ title: '', company: '', source: 'User-added document', publishedAt: '', text: '' });
    setNotice(`Added user document “${doc.title}” — labelled user-added, chunked locally for search.`);
  }
  async function onDocFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    const text = await file.text();
    setDocForm({ ...docForm, title: docForm.title || file.name, text });
    setNotice(`Loaded ${file.name} into the form — review date/company, then add. Nothing was saved yet.`);
  }
  function addHolding() {
    const quantity = Number(holdingForm.quantity); const avgPrice = Number(holdingForm.avgPrice);
    const currentPrice = Number(holdingForm.currentPrice);
    if (!holdingForm.symbol.trim() || ![quantity, avgPrice, currentPrice].every((n) => Number.isFinite(n) && n > 0)) {
      setNotice('Holding needs symbol and positive quantity/prices.'); return;
    }
    const next: Holding[] = [...holdings.filter((h) => h.source !== 'sample'), {
      id: crypto.randomUUID(), symbol: holdingForm.symbol.trim().toUpperCase(),
      sector: holdingForm.sector.trim() || 'Unclassified', quantity, avgPrice, currentPrice,
      source: 'manual', fundOverlapPct: holdingForm.fundOverlapPct ? Number(holdingForm.fundOverlapPct) : undefined,
    }];
    setHoldings(next);
    window.localStorage.setItem('stocksense-demo-holdings', JSON.stringify(next));
    setHoldingForm({ symbol: '', sector: '', quantity: '', avgPrice: '', currentPrice: '', fundOverlapPct: '' });
    setNotice('Holding saved locally. Sample holdings were replaced once you added your own.');
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="border-b border-[#17301f] pb-8">
        <p className="terminal-label text-[#1ad96b]">Phase 4 · Filing-grounded research + X-Ray</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">Evidence first.<br /><span className="text-[#8aa391]">Opinion never.</span></h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-[#a8b8aa]">
          Hybrid keyword + TF-IDF search over a clearly labelled SAMPLE filing corpus plus documents you add.
          Every answer carries source/date citations; no evidence means abstention. No buy/sell call, no target price.
        </p>
        {notice ? <p className="mt-4 border border-[#245233] bg-[#07140b] px-4 py-3 text-sm text-[#b7e8c6]">{notice}</p> : null}
      </header>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><Search className="h-4 w-4 text-[#1ad96b]" /> Research agent · local hybrid search</p>
          <div className="mt-5 grid gap-4">
            <Field label="Question"><textarea className={inputClass} rows={3} value={question} onChange={(e) => setQuestion(e.target.value)} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Point-in-time as of (optional)"><input type="date" className={inputClass} value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field>
              <Field label="Company filter (optional)"><input className={inputClass} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="RELIANCE" /></Field>
            </div>
            <button type="button" onClick={ask} className="bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Search evidence</button>
          </div>
          {result ? (
            <div className="mt-5 border border-[#245233] bg-[#020805] p-4">
              <p className={`text-sm font-semibold ${result.abstained ? 'text-[#ffb3ae]' : 'text-[#1ad96b]'}`}>
                {result.abstained ? 'Abstained — no evidence' : `${result.citations.length} cited chunk(s)`}
              </p>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6 text-[#dce8dc]">{result.answer}</pre>
            </div>
          ) : null}
          <p className="terminal-label mt-6">Loaded documents</p>
          <ul className="mt-2 space-y-2 text-sm text-[#a8b8aa]">
            {docs.map((d) => <li key={d.id}><span className={d.origin === 'sample' ? 'text-[#ffb3ae]' : 'text-[#1ad96b]'}>{d.origin.toUpperCase()}</span> · {d.company} · {d.title} · {d.publishedAt} · {d.source}</li>)}
          </ul>
        </div>

        <div className="space-y-6">
          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><BookOpenText className="h-4 w-4 text-[#1ad96b]" /> Add filing / document text</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Field label="Title"><input className={inputClass} value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} /></Field>
              <Field label="Company"><input className={inputClass} value={docForm.company} onChange={(e) => setDocForm({ ...docForm, company: e.target.value })} /></Field>
              <Field label="Source"><input className={inputClass} value={docForm.source} onChange={(e) => setDocForm({ ...docForm, source: e.target.value })} /></Field>
              <Field label="Published date"><input type="date" className={inputClass} value={docForm.publishedAt} onChange={(e) => setDocForm({ ...docForm, publishedAt: e.target.value })} /></Field>
            </div>
            <Field label="Document text"><textarea className={`${inputClass} mt-3`} rows={5} value={docForm.text} onChange={(e) => setDocForm({ ...docForm, text: e.target.value })} placeholder="Paste announcement / results text…" /></Field>
            <label className="mt-3 block cursor-pointer border border-dashed border-[#245233] bg-[#020805] px-4 py-3 text-center text-sm text-[#dce8dc]">
              Load .txt/.md/.csv into form<input type="file" accept=".txt,.md,.csv,text/plain" className="sr-only" onChange={onDocFile} />
            </label>
            <button type="button" onClick={addDocument} className="mt-3 w-full border border-[#245233] px-5 py-3 text-sm font-semibold text-[#dce8dc]">Add document to local corpus</button>
          </div>
          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><Network className="h-4 w-4 text-[#1ad96b]" /> Knowledge graph · sample relationships</p>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-[#a8b8aa]">
              {sampleKnowledgeGraph().map((e) => (
                <li key={`${e.from}-${e.to}`} className="border-l-2 border-[#245233] pl-3">
                  <span className="text-[#f4fbf0]">{e.from}</span> —{e.relation}→ <span className="text-[#f4fbf0]">{e.to}</span>
                  <span className="block text-xs text-[#718474]">Evidence: {e.evidence}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs leading-5 text-[#718474]">Extracted entities: {entities.slice(0, 12).join(' · ') || 'none yet'}</p>
          </div>
        </div>
      </section>

      <section className="mt-6 terminal-panel p-5 sm:p-6">
        <p className="terminal-label flex items-center gap-2"><PieChart className="h-4 w-4 text-[#1ad96b]" /> Portfolio X-Ray</p>
        <div className="mt-4 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-sm text-[#a8b8aa]">Total {money(xray.total)} · concentration {xray.concentration} (HHI {xray.hhi}) ·
              equity drift vs target {xray.driftPct}% {holdings.some((h) => h.source === 'sample') ? '· SAMPLE holdings' : '· your local holdings'}</p>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#718474]"><tr><th className="py-2 pr-3">Symbol</th><th className="py-2 pr-3">Sector</th><th className="py-2 pr-3">Weight</th><th className="py-2 pr-3">Value</th><th className="py-2">P&L</th></tr></thead>
              <tbody>{xray.holdings.map((h) => (
                <tr key={h.id} className="border-t border-[#17301f] text-[#dce8dc]">
                  <td className="py-2.5 pr-3">{h.symbol}</td><td className="py-2.5 pr-3">{h.sector}</td>
                  <td className="py-2.5 pr-3">{h.weightPct}%</td><td className="py-2.5 pr-3">{money(h.value)}</td>
                  <td className={`py-2.5 ${h.pnl >= 0 ? 'text-[#1ad96b]' : 'text-[#ff4d47]'}`}>{money(h.pnl)}</td></tr>
              ))}</tbody></table></div>
            <p className="mt-3 text-sm text-[#a8b8aa]">Sectors: {xray.sectors.map((s) => `${s.sector} ${s.pct}%`).join(' · ')}</p>
            {xray.warnings.map((w) => <p key={w} className="mt-2 text-sm leading-6 text-[#ffb3ae]">{w}</p>)}
          </div>
          <div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Symbol"><input className={inputClass} value={holdingForm.symbol} onChange={(e) => setHoldingForm({ ...holdingForm, symbol: e.target.value })} /></Field>
              <Field label="Sector"><input className={inputClass} value={holdingForm.sector} onChange={(e) => setHoldingForm({ ...holdingForm, sector: e.target.value })} /></Field>
              <Field label="Quantity"><input type="number" className={inputClass} value={holdingForm.quantity} onChange={(e) => setHoldingForm({ ...holdingForm, quantity: e.target.value })} /></Field>
              <Field label="Fund overlap %"><input type="number" className={inputClass} value={holdingForm.fundOverlapPct} onChange={(e) => setHoldingForm({ ...holdingForm, fundOverlapPct: e.target.value })} /></Field>
              <Field label="Avg price"><input type="number" className={inputClass} value={holdingForm.avgPrice} onChange={(e) => setHoldingForm({ ...holdingForm, avgPrice: e.target.value })} /></Field>
              <Field label="Current price"><input type="number" className={inputClass} value={holdingForm.currentPrice} onChange={(e) => setHoldingForm({ ...holdingForm, currentPrice: e.target.value })} /></Field>
              <Field label="Target equity %"><input type="number" className={inputClass} value={targetEquity} onChange={(e) => setTargetEquity(Number(e.target.value))} /></Field>
            </div>
            <button type="button" onClick={addHolding} className="mt-4 inline-flex items-center gap-2 bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]"><Plus className="h-4 w-4" /> Add holding</button>
            <p className="mt-3 text-xs leading-5 text-[#718474]">Prices are entered by you — not a live feed. Overlap is a warning structure until fund holdings are imported.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
