'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle, BookOpenCheck, Brain, CalendarRange, Download, FileUp,
  Plus, ShieldCheck, Trash2,
} from 'lucide-react';
import {
  analyzeJournal, buildMemory, grossPnl, holdingMinutes, markDuplicates, netPnl,
  parseJournalCsv, rMultiple, sampleJournalTrades, summarizeHotState, tradesToCsv,
  weeklyMirror, SAMPLE_CSV_TEMPLATE,
  type CsvImportPreview, type JournalTrade, type PlanAdherence, type TradeReview,
} from '../lib/domain/journal';
import type { Direction, Segment } from '../lib/domain/trade-check';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '../lib/supabase/client';

const inputClass =
  'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';
const money = (v: number) =>
  `${v < 0 ? '−' : ''}₹${Math.abs(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const pnlClass = (v: number) => (v > 0 ? 'text-[#1ad96b]' : v < 0 ? 'text-[#ff4d47]' : 'text-[#a8b8aa]');

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="terminal-label">{label}</span>
      <span className="mt-2 block">{children}</span>
    </label>
  );
}
function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string; tone?: number }) {
  return (
    <div className="terminal-panel min-w-0 p-4">
      <p className="terminal-label">{label}</p>
      <p className={`terminal-number mt-2 break-words text-2xl font-semibold ${tone === undefined ? 'text-[#f4fbf0]' : pnlClass(tone)}`}>{value}</p>
      {sub ? <p className="mt-1 text-xs leading-5 text-[#8aa391]">{sub}</p> : null}
    </div>
  );
}
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  URL.revokeObjectURL(url);
}
function toLocalInput(iso: string) {
  const d = new Date(iso); const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type Dataset = 'mine' | 'sample';
type AuthState = 'checking' | 'demo' | 'signed-out' | 'signed-in';

export function JournalScreen() {
  const [authState, setAuthState] = useState<AuthState>(isSupabaseConfigured ? 'checking' : 'demo');
  const [userId, setUserId] = useState<string | null>(null);
  const [dataset, setDataset] = useState<Dataset>('mine');
  const [mine, setMine] = useState<JournalTrade[]>([]);
  const [sample, setSample] = useState<JournalTrade[]>(() => sampleJournalTrades());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [plans, setPlans] = useState<Array<{ overrideReason?: string; result?: { verdict?: string } }>>([]);
  const [profile, setProfile] = useState<{ riskPerTrade?: number; dailyLossLimit?: number; maxTradesPerDay?: number; segment?: string } | null>(null);
  const [preview, setPreview] = useState<CsvImportPreview | null>(null);
  const [previewName, setPreviewName] = useState('');
  const [confirmPartial, setConfirmPartial] = useState(false);
  const [manual, setManual] = useState({
    symbol: '', segment: 'equity-intraday' as Segment, direction: 'long' as Direction,
    entryAt: '', exitAt: '', entryPrice: '', exitPrice: '', quantity: '', charges: '0',
    setup: '', planned: 'yes', planAdherence: 'followed' as PlanAdherence,
    emotion: 'calm', mistakeTags: '', notes: '', riskAmount: '',
  });
  const [review, setReview] = useState({ followedPlan: 'yes', exitReason: '', mistake: '', lesson: '', rating: '3' });

  const trades = dataset === 'sample' ? sample : mine;
  const sorted = useMemo(() => [...trades].sort((a, b) => b.exitAt.localeCompare(a.exitAt)), [trades]);
  const selected = sorted.find((t) => t.id === selectedId) ?? sorted[0] ?? null;
  const analysis = useMemo(() => analyzeJournal(trades, dataset === 'mine' ? plans : []), [trades, plans, dataset]);
  const mirror = useMemo(() => weeklyMirror(trades), [trades]);
  const memory = useMemo(() => buildMemory(trades, dataset === 'mine' ? profile : null), [trades, profile, dataset]);
  const duplicateInfo = useMemo(
    () => (preview ? markDuplicates(preview.trades, mine) : null), [preview, mine]);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('dataset') === 'sample') setDataset('sample');
    try {
      const savedPlans = window.localStorage.getItem('stocksense-demo-plan-history');
      const savedProfile = window.localStorage.getItem('stocksense-demo-risk-profile');
      if (savedPlans) setPlans(JSON.parse(savedPlans));
      if (savedProfile) setProfile(JSON.parse(savedProfile));
    } catch { /* demo extras are optional */ }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!isSupabaseConfigured) {
        try {
          const saved = window.localStorage.getItem('stocksense-demo-journal-trades');
          const savedSample = window.localStorage.getItem('stocksense-demo-journal-sample');
          if (saved) setMine(JSON.parse(saved) as JournalTrade[]);
          if (savedSample) setSample(JSON.parse(savedSample) as JournalTrade[]);
        } catch { setNotice('Local journal could not be read; starting empty.'); }
        return;
      }
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;
      const { data } = await supabase.auth.getSession();
      if (cancelled) return;
      const user = data.session?.user;
      if (!user) { setAuthState('signed-out'); return; }
      setUserId(user.id); setAuthState('signed-in');
      const [{ data: rows, error: tradeError }, { data: reviews }] = await Promise.all([
        supabase.from('trades').select('*').eq('user_id', user.id).order('exit_at', { ascending: false }).limit(500),
        supabase.from('trade_reviews').select('*').eq('user_id', user.id),
      ]);
      if (cancelled) return;
      if (tradeError) {
        setError(`Journal tables could not be loaded (${tradeError.message}). Run the Phase 2 migration, then reload.`);
        return;
      }
      const reviewByTrade = new Map((reviews ?? []).map((r) => [String(r.trade_id), r]));
      setMine((rows ?? []).map((row) => {
        const r = reviewByTrade.get(String(row.id));
        return {
          id: String(row.id), source: row.source === 'import' ? 'import' : 'manual',
          symbol: String(row.symbol), segment: row.segment as Segment,
          direction: row.direction as Direction,
          entryAt: String(row.entry_at), exitAt: String(row.exit_at),
          entryPrice: Number(row.entry_price), exitPrice: Number(row.exit_price),
          quantity: Number(row.quantity), charges: Number(row.charges_paise) / 100,
          setup: row.setup ?? '', planned: row.planned,
          planAdherence: (row.plan_adherence ?? 'unknown') as PlanAdherence,
          emotion: row.emotion ?? '', notes: row.notes ?? '',
          mistakeTags: Array.isArray(row.mistake_tags) ? row.mistake_tags : [],
          riskAmount: row.risk_amount_paise ? Number(row.risk_amount_paise) / 100 : null,
          externalId: row.external_id ?? undefined,
          review: r ? {
            followedPlan: r.followed_plan, exitReason: r.exit_reason ?? '',
            mistake: r.mistake ?? '', lesson: r.lesson ?? '',
            rating: Number(r.rating ?? 3), reviewedAt: String(r.reviewed_at),
          } : undefined,
        } as JournalTrade;
      }));
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (selected?.review) {
      setReview({
        followedPlan: selected.review.followedPlan === null ? 'unknown' : selected.review.followedPlan ? 'yes' : 'no',
        exitReason: selected.review.exitReason, mistake: selected.review.mistake,
        lesson: selected.review.lesson, rating: String(selected.review.rating),
      });
    } else {
      setReview({ followedPlan: 'yes', exitReason: '', mistake: '', lesson: '', rating: '3' });
    }
  }, [selected?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  function persistMine(next: JournalTrade[]) {
    setMine(next);
    if (authState === 'demo') {
      window.localStorage.setItem('stocksense-demo-journal-trades', JSON.stringify(next));
      window.localStorage.setItem('stocksense-demo-journal-hotstate', JSON.stringify(summarizeHotState(next)));
    }
  }
  function persistSample(next: JournalTrade[]) {
    setSample(next);
    window.localStorage.setItem('stocksense-demo-journal-sample', JSON.stringify(next));
  }

  async function saveMemoriesAccount(next: JournalTrade[]) {
    if (authState !== 'signed-in' || !userId) return;
    const supabase = getSupabaseBrowserClient(); if (!supabase) return;
    const patterns = buildMemory(next, profile).patterns;
    if (!patterns.length) return;
    await supabase.from('memories').upsert(patterns.map((p) => ({
      user_id: userId, layer: 'pattern', memory_key: p.id, label: p.label, detail: p.detail,
      evidence_trade_ids: p.tradeIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id)),
      evidence_count: p.evidenceCount, updated_at: new Date().toISOString(),
    })), { onConflict: 'user_id,layer,memory_key' });
  }

  async function addTrades(incoming: JournalTrade[], importMeta?: {
    name: string; preview: CsvImportPreview; duplicateCount: number;
  }) {
    const next = [...incoming, ...mine];
    persistMine(next); setDataset('mine');
    if (incoming[0]) setSelectedId(incoming[0].id);
    if (authState === 'signed-in' && userId) {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        let importId: string | null = null;
        if (importMeta) {
          const { data } = await supabase.from('imports').insert({
            user_id: userId, source_name: importMeta.name,
            broker_hint: importMeta.preview.brokerHint, format: importMeta.preview.format,
            total_rows: importMeta.preview.totalRows, imported_rows: incoming.length,
            failed_rows: importMeta.preview.errors.length,
            duplicate_rows: importMeta.duplicateCount,
            unmatched_rows: importMeta.preview.unmatched.length,
            errors: importMeta.preview.errors,
          }).select('id').single();
          importId = data?.id ?? null;
        }
        const { error: insertError } = await supabase.from('trades').insert(incoming.map((t) => ({
          id: t.id, user_id: userId, import_id: importId,
          source: t.source === 'import' ? 'import' : 'manual',
          external_id: t.externalId ?? null, symbol: t.symbol, segment: t.segment,
          direction: t.direction, entry_at: t.entryAt, exit_at: t.exitAt,
          entry_price: t.entryPrice, exit_price: t.exitPrice, quantity: t.quantity,
          charges_paise: Math.round(t.charges * 100),
          gross_pnl_paise: Math.round(grossPnl(t) * 100),
          net_pnl_paise: Math.round(netPnl(t) * 100),
          setup: t.setup || null, planned: t.planned, plan_adherence: t.planAdherence,
          emotion: t.emotion || null, notes: t.notes || null, mistake_tags: t.mistakeTags,
          risk_amount_paise: t.riskAmount ? Math.round(t.riskAmount * 100) : null,
        })));
        if (insertError) setError(`Shown locally, but account save failed: ${insertError.message}`);
        else void saveMemoriesAccount(next);
      }
    }
  }

  async function onManual(event: FormEvent) {
    event.preventDefault(); setError(null); setNotice(null);
    const entryPrice = Number(manual.entryPrice); const exitPrice = Number(manual.exitPrice);
    const quantity = Number(manual.quantity); const charges = Number(manual.charges || 0);
    if (!manual.symbol.trim() || !manual.entryAt || !manual.exitAt ||
        ![entryPrice, exitPrice, quantity].every((n) => Number.isFinite(n) && n > 0) ||
        !Number.isFinite(charges) || charges < 0) {
      setError('Fill symbol, entry/exit time, positive prices and quantity. Charges cannot be negative.');
      return;
    }
    if (new Date(manual.exitAt) < new Date(manual.entryAt)) {
      setError('Exit time cannot be before entry time.'); return;
    }
    const trade: JournalTrade = {
      id: crypto.randomUUID(), source: 'manual', symbol: manual.symbol.trim().toUpperCase(),
      segment: manual.segment, direction: manual.direction,
      entryAt: new Date(manual.entryAt).toISOString(), exitAt: new Date(manual.exitAt).toISOString(),
      entryPrice, exitPrice, quantity, charges, setup: manual.setup.trim() || 'Manual',
      planned: manual.planned === 'unknown' ? null : manual.planned === 'yes',
      planAdherence: manual.planAdherence, emotion: manual.emotion,
      notes: manual.notes.trim(),
      mistakeTags: manual.mistakeTags.split(',').map((s) => s.trim()).filter(Boolean),
      riskAmount: manual.riskAmount ? Number(manual.riskAmount) : null,
    };
    await addTrades([trade]);
    setNotice(`Saved ${trade.symbol}. Net P&L after entered charges: ${money(netPnl(trade))}.`);
  }

  async function onCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setError(null); setNotice(null); setConfirmPartial(false);
    const text = await file.text();
    setPreview(parseJournalCsv(text)); setPreviewName(file.name);
  }

  async function importPreview() {
    if (!preview || !duplicateInfo) return;
    const needsConfirm = preview.errors.length > 0 || preview.unmatched.length > 0 || duplicateInfo.duplicates.length > 0;
    if (needsConfirm && !confirmPartial) {
      setError('Preview has failed, duplicate or unmatched rows. Tick the confirmation so nothing is skipped silently.');
      return;
    }
    if (!duplicateInfo.fresh.length) { setError('No new trades to import.'); return; }
    await addTrades(duplicateInfo.fresh, {
      name: previewName, preview, duplicateCount: duplicateInfo.duplicates.length,
    });
    setNotice(`Imported ${duplicateInfo.fresh.length} completed trade(s). ` +
      `${preview.errors.length} failed, ${duplicateInfo.duplicates.length} duplicate, ${preview.unmatched.length} unmatched row(s) were not imported.`);
    setPreview(null); setConfirmPartial(false);
  }

  async function saveReview() {
    if (!selected) return;
    const nextReview: TradeReview = {
      followedPlan: review.followedPlan === 'unknown' ? null : review.followedPlan === 'yes',
      exitReason: review.exitReason.trim(), mistake: review.mistake.trim(),
      lesson: review.lesson.trim(), rating: Math.min(5, Math.max(1, Number(review.rating) || 3)),
      reviewedAt: new Date().toISOString(),
    };
    const update = (list: JournalTrade[]) =>
      list.map((t) => (t.id === selected.id ? { ...t, review: nextReview } : t));
    if (dataset === 'sample') persistSample(update(sample));
    else {
      const next = update(mine); persistMine(next);
      if (authState === 'signed-in' && userId) {
        const supabase = getSupabaseBrowserClient();
        const { error: reviewError } = await supabase!.from('trade_reviews').upsert({
          user_id: userId, trade_id: selected.id, followed_plan: nextReview.followedPlan,
          exit_reason: nextReview.exitReason || null, mistake: nextReview.mistake || null,
          lesson: nextReview.lesson || null, rating: nextReview.rating,
          reviewed_at: nextReview.reviewedAt, updated_at: nextReview.reviewedAt,
        }, { onConflict: 'user_id,trade_id' });
        if (reviewError) setError(`Review shown locally, but account save failed: ${reviewError.message}`);
        else void saveMemoriesAccount(next);
      }
    }
    setNotice(`60-second review saved for ${selected.symbol}.`);
  }

  async function deleteSelected() {
    if (!selected || !window.confirm(`Delete ${selected.symbol} journal entry?`)) return;
    if (dataset === 'sample') persistSample(sample.filter((t) => t.id !== selected.id));
    else {
      persistMine(mine.filter((t) => t.id !== selected.id));
      if (authState === 'signed-in' && userId) {
        const supabase = getSupabaseBrowserClient();
        await supabase?.from('trades').delete().eq('id', selected.id).eq('user_id', userId);
      }
    }
    setSelectedId(null); setNotice('Journal entry deleted.');
  }

  async function clearDataset() {
    const label = dataset === 'sample' ? 'sample data' : 'your journal and local memory';
    if (!window.confirm(`Delete all ${label}? This cannot be undone.`)) return;
    if (dataset === 'sample') { persistSample([]); }
    else {
      persistMine([]);
      window.localStorage.removeItem('stocksense-demo-journal-hotstate');
      if (authState === 'signed-in' && userId) {
        const supabase = getSupabaseBrowserClient();
        await supabase?.from('trade_reviews').delete().eq('user_id', userId);
        await supabase?.from('memories').delete().eq('user_id', userId);
        await supabase?.from('trades').delete().eq('user_id', userId);
        await supabase?.from('imports').delete().eq('user_id', userId);
      }
    }
    setSelectedId(null); setNotice(`${label} deleted.`);
  }

  if (authState === 'checking') {
    return <div className="mx-auto max-w-[1440px] px-4 py-16 text-[#a8b8aa]">Checking session…</div>;
  }
  if (authState === 'signed-out') {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <p className="terminal-label text-[#ff4d47]">Protected route</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em] text-[#f4fbf0]">Sign in to open your journal.</h1>
        <p className="mt-4 text-sm leading-6 text-[#a8b8aa]">Supabase is configured, so account journal data stays separate from local demo data.</p>
        <Link href="/signin" className="mt-7 inline-flex bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Go to sign in</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="grid gap-6 border-b border-[#17301f] pb-8 lg:grid-cols-[1fr_380px]">
        <div>
          <p className="terminal-label text-[#1ad96b]">Journal · Behaviour memory</p>
          <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">
            Your habits,<br /><span className="text-[#8aa391]">with evidence.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-[#a8b8aa]">
            Completed trades, 60-second reviews and deterministic pattern memory.
            No tips, no target prices, no prediction — only what your own record proves.
          </p>
        </div>
        <div className="terminal-panel p-5">
          <p className="terminal-label">Dataset</p>
          <div className="mt-3 grid grid-cols-2 border border-[#245233]">
            {(['mine', 'sample'] as Dataset[]).map((d) => (
              <button key={d} type="button" onClick={() => { setDataset(d); setSelectedId(null); }}
                aria-pressed={dataset === d}
                className={`px-3 py-2.5 text-sm font-semibold ${dataset === d ? 'bg-[#1ad96b] text-[#03130a]' : 'bg-[#020805] text-[#a8b8aa]'}`}>
                {d === 'mine' ? (authState === 'signed-in' ? 'My account' : 'My demo journal') : 'Sample data'}
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs leading-5 text-[#8aa391]">
            {dataset === 'sample'
              ? 'SAMPLE ONLY — clearly separated, never mixed with your entries. Clear it any time below.'
              : authState === 'signed-in'
                ? 'Account journal. Rows are protected by Supabase RLS own-row policies.'
                : 'Local demo journal in this browser only. Authentication is paused; nothing here is an account.'}
          </p>
          <p className="mt-2 text-xs leading-5 text-[#718474]">
            P&L uses charges you enter/import. Slippage and spread are not estimated.
          </p>
        </div>
      </header>

      {notice ? <p className="mt-5 border border-[#245233] bg-[#07140b] px-4 py-3 text-sm text-[#b7e8c6]">{notice}</p> : null}
      {error ? <p className="mt-5 flex gap-2 border border-[#5c211d] bg-[#1a0806] px-4 py-3 text-sm text-[#ffb3ae]"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p> : null}

      <section className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Journal analytics">
        <Stat label="Net P&L after charges" value={money(analysis.netPnl)} tone={analysis.netPnl}
          sub={`${analysis.trades} completed trade(s) · gross ${money(analysis.grossPnl)}`} />
        <Stat label="Expectancy / trade" value={money(analysis.expectancy)} tone={analysis.expectancy}
          sub={`Win rate ${analysis.winRate}% · profit factor ${analysis.profitFactor === Infinity ? '∞' : analysis.profitFactor}`} />
        <Stat label="Cost drag" value={money(analysis.totalCharges)}
          sub={`${analysis.costDragPct}% of absolute gross P&L`} />
        <Stat label="Plan adherence" value={analysis.planAdherencePct === null ? 'Not recorded' : `${analysis.planAdherencePct}%`}
          sub={`${analysis.reviewedPct}% reviewed · ${analysis.escalationCount} post-loss size-up(s)`} />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><CalendarRange className="h-4 w-4 text-[#1ad96b]" /> Weekly Mirror</p>
          <h2 className="mt-3 text-2xl font-semibold text-[#f4fbf0]">
            {mirror.trades} trade(s) this week · <span className={pnlClass(mirror.netPnl)}>{money(mirror.netPnl)}</span>
          </h2>
          <dl className="mt-5 space-y-4 text-sm leading-6 text-[#a8b8aa]">
            <div><dt className="terminal-label">Most expensive habit</dt>
              <dd className="mt-1">{mirror.mostExpensiveHabit
                ? `${mirror.mostExpensiveHabit.label} — ${money(mirror.mostExpensiveHabit.netPnl)} across ${mirror.mostExpensiveHabit.count} trade(s). Evidence: ${mirror.mostExpensiveHabit.tradeIds.join(', ')}`
                : 'No costly repeated habit proven this week yet.'}</dd></div>
            <div><dt className="terminal-label">Best setup</dt>
              <dd className="mt-1">{mirror.bestSetup
                ? `${mirror.bestSetup.setup} — expectancy ${money(mirror.bestSetup.expectancy)} over ${mirror.bestSetup.trades} trade(s).`
                : 'Not enough trades this week.'}</dd></div>
            <div><dt className="terminal-label">One focus</dt><dd className="mt-1 text-[#dce8dc]">{mirror.focus}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-[#718474]">Deterministic summary from your rows — no AI claim, no market prediction.</p>
        </div>

        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><Brain className="h-4 w-4 text-[#1ad96b]" /> Persistent memory</p>
          <div className="mt-4 grid gap-4 text-sm leading-6 text-[#a8b8aa] sm:grid-cols-2">
            <div>
              <p className="terminal-label">Profile memory</p>
              <ul className="mt-2 space-y-1">
                <li>Recorded trades: {memory.profile.recordedTrades}</li>
                <li>Baseline quantity: {memory.profile.baselineQuantity ?? '—'}</li>
                <li>Risk / trade: {memory.profile.riskPerTrade ? money(memory.profile.riskPerTrade) : '—'}</li>
                <li>Daily loss limit: {memory.profile.dailyLossLimit ? money(memory.profile.dailyLossLimit) : '—'}</li>
              </ul>
            </div>
            <div>
              <p className="terminal-label">Episodic memory</p>
              <ul className="mt-2 space-y-1">
                {memory.episodic.slice(0, 4).map((e) => (
                  <li key={e.id}>{e.symbol} · <span className={pnlClass(e.netPnl)}>{money(e.netPnl)}</span> · {e.setup}</li>
                ))}
                {!memory.episodic.length ? <li>No episodes recorded yet.</li> : null}
              </ul>
            </div>
          </div>
          <p className="terminal-label mt-5">Pattern memory · evidence required</p>
          <ul className="mt-2 space-y-3 text-sm leading-6 text-[#a8b8aa]">
            {memory.patterns.map((p) => (
              <li key={p.id} className="border-l-2 border-[#245233] pl-3">
                <span className="font-semibold text-[#f4fbf0]">{p.label}</span> — {p.detail}
                <span className="block break-all text-xs text-[#718474]">Evidence ({p.evidenceCount}): {p.tradeIds.join(', ')}</span>
              </li>
            ))}
            {!memory.patterns.length ? <li>No recurring pattern has enough evidence yet.</li> : null}
          </ul>
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label">Setup expectancy</p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#718474]">
                <tr><th className="py-2 pr-3">Setup</th><th className="py-2 pr-3">Trades</th><th className="py-2 pr-3">Win %</th><th className="py-2 pr-3">Expectancy</th><th className="py-2">Net</th></tr>
              </thead>
              <tbody>
                {analysis.setupStats.map((s) => (
                  <tr key={s.setup} className="border-t border-[#17301f] text-[#dce8dc]">
                    <td className="py-2.5 pr-3">{s.setup}</td><td className="py-2.5 pr-3">{s.trades}</td>
                    <td className="py-2.5 pr-3">{s.winRate}%</td>
                    <td className={`py-2.5 pr-3 ${pnlClass(s.expectancy)}`}>{money(s.expectancy)}</td>
                    <td className={`py-2.5 ${pnlClass(s.netPnl)}`}>{money(s.netPnl)}</td>
                  </tr>
                ))}
                {!analysis.setupStats.length ? <tr><td className="py-3 text-[#8aa391]" colSpan={5}>Add or import trades to see setup evidence.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-[#718474]">
            Winner hold avg {analysis.avgWinnerHoldMin} min · loser hold avg {analysis.avgLoserHoldMin} min.
            {analysis.overrideCount ? ` Guardrail overrides recorded: ${analysis.overrideCount}; outcome known for ${analysis.overrideOutcomeKnown}.` : ''}
          </p>
        </div>
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label">Time-of-day P&L · exit hour</p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {analysis.timeOfDay.map((b) => (
              <div key={b.bucket} className="border border-[#17301f] bg-[#020805] p-3">
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#718474]">{b.bucket}</p>
                <p className={`terminal-number mt-1 text-lg font-semibold ${pnlClass(b.netPnl)}`}>{money(b.netPnl)}</p>
                <p className="text-xs text-[#8aa391]">{b.trades} trade(s)</p>
              </div>
            ))}
          </div>
          <p className="mt-4 flex gap-2 text-xs leading-5 text-[#718474]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#1ad96b]" />
            Journal hot-state (today P&L, baseline quantity, last loss) feeds Trade Check in demo mode.
          </p>
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <form onSubmit={onManual} className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><Plus className="h-4 w-4 text-[#1ad96b]" /> Manual completed trade</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Symbol"><input className={inputClass} value={manual.symbol} onChange={(e) => setManual({ ...manual, symbol: e.target.value })} placeholder="RELIANCE" /></Field>
            <Field label="Setup"><input className={inputClass} value={manual.setup} onChange={(e) => setManual({ ...manual, setup: e.target.value })} placeholder="Breakout retest" /></Field>
            <Field label="Segment"><select className={inputClass} value={manual.segment} onChange={(e) => setManual({ ...manual, segment: e.target.value as Segment })}>
              <option value="equity-intraday">Equity intraday</option><option value="equity-delivery">Equity delivery</option>
              <option value="futures">Futures</option><option value="options">Options</option></select></Field>
            <Field label="Direction"><select className={inputClass} value={manual.direction} onChange={(e) => setManual({ ...manual, direction: e.target.value as Direction })}>
              <option value="long">Long</option><option value="short">Short</option></select></Field>
            <Field label="Entry time"><input type="datetime-local" className={inputClass} value={manual.entryAt} onChange={(e) => setManual({ ...manual, entryAt: e.target.value })} /></Field>
            <Field label="Exit time"><input type="datetime-local" className={inputClass} value={manual.exitAt} onChange={(e) => setManual({ ...manual, exitAt: e.target.value })} /></Field>
            <Field label="Entry price"><input inputMode="decimal" className={inputClass} value={manual.entryPrice} onChange={(e) => setManual({ ...manual, entryPrice: e.target.value })} /></Field>
            <Field label="Exit price"><input inputMode="decimal" className={inputClass} value={manual.exitPrice} onChange={(e) => setManual({ ...manual, exitPrice: e.target.value })} /></Field>
            <Field label="Quantity"><input inputMode="decimal" className={inputClass} value={manual.quantity} onChange={(e) => setManual({ ...manual, quantity: e.target.value })} /></Field>
            <Field label="Charges ₹"><input inputMode="decimal" className={inputClass} value={manual.charges} onChange={(e) => setManual({ ...manual, charges: e.target.value })} /></Field>
            <Field label="Planned?"><select className={inputClass} value={manual.planned} onChange={(e) => setManual({ ...manual, planned: e.target.value })}>
              <option value="yes">Planned</option><option value="no">Unplanned</option><option value="unknown">Unknown</option></select></Field>
            <Field label="Plan adherence"><select className={inputClass} value={manual.planAdherence} onChange={(e) => setManual({ ...manual, planAdherence: e.target.value as PlanAdherence })}>
              <option value="followed">Followed</option><option value="partial">Partial</option>
              <option value="broke">Broke plan</option><option value="unknown">Unknown</option></select></Field>
            <Field label="Emotion / state"><input className={inputClass} value={manual.emotion} onChange={(e) => setManual({ ...manual, emotion: e.target.value })} /></Field>
            <Field label="Planned risk ₹ (for R)"><input inputMode="decimal" className={inputClass} value={manual.riskAmount} onChange={(e) => setManual({ ...manual, riskAmount: e.target.value })} /></Field>
            <Field label="Mistake tags (comma separated)"><input className={inputClass} value={manual.mistakeTags} onChange={(e) => setManual({ ...manual, mistakeTags: e.target.value })} placeholder="revenge trade, early exit" /></Field>
            <Field label="Notes"><input className={inputClass} value={manual.notes} onChange={(e) => setManual({ ...manual, notes: e.target.value })} /></Field>
          </div>
          <button type="submit" className="mt-5 w-full bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Save completed trade</button>
        </form>

        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><FileUp className="h-4 w-4 text-[#1ad96b]" /> CSV import</p>
          <p className="mt-3 text-sm leading-6 text-[#a8b8aa]">
            Generic completed-trade CSV, or buy/sell execution rows matched FIFO.
            Header mapping covers Zerodha/Groww/Upstox-style tradebooks where columns are recognisable.
            Preview first — failed, duplicate and unmatched rows are never skipped silently.
          </p>
          <label className="mt-5 block cursor-pointer border border-dashed border-[#245233] bg-[#020805] px-4 py-6 text-center text-sm text-[#dce8dc] hover:border-[#1ad96b]">
            Choose CSV file
            <input type="file" accept=".csv,text/csv" className="sr-only" onChange={onCsv} />
          </label>
          <button type="button" onClick={() => download('stocksense-journal-template.csv', SAMPLE_CSV_TEMPLATE, 'text/csv')}
            className="mt-3 inline-flex items-center gap-2 border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc] hover:border-[#1ad96b]">
            <Download className="h-4 w-4" /> Download sample CSV template
          </button>
          {preview && duplicateInfo ? (
            <div className="mt-5 border border-[#245233] bg-[#020805] p-4 text-sm leading-6 text-[#a8b8aa]">
              <p className="font-semibold text-[#f4fbf0]">{previewName}</p>
              <p>{preview.brokerHint} · {preview.format} · {preview.totalRows} data row(s)</p>
              <ul className="mt-2 space-y-1">
                <li><span className="text-[#1ad96b]">{duplicateInfo.fresh.length}</span> new completed trade(s) ready</li>
                <li><span className="text-[#ff4d47]">{preview.errors.length}</span> failed row(s)</li>
                <li>{duplicateInfo.duplicates.length} duplicate(s) already in journal</li>
                <li>{preview.unmatched.length} unmatched execution(s) still open</li>
              </ul>
              {preview.errors.length ? (
                <ul className="mt-3 max-h-36 overflow-auto border-t border-[#17301f] pt-3 text-xs">
                  {preview.errors.map((e) => <li key={`${e.row}-${e.message}`}>Row {e.row}: {e.message}</li>)}
                </ul>
              ) : null}
              {preview.unmatched.length ? (
                <ul className="mt-2 max-h-28 overflow-auto text-xs">
                  {preview.unmatched.map((u) => (
                    <li key={u.id}>Unmatched row {u.row}: {u.side} {u.quantity} {u.symbol} @ {u.price}</li>
                  ))}
                </ul>
              ) : null}
              {(preview.errors.length > 0 || preview.unmatched.length > 0 || duplicateInfo.duplicates.length > 0) ? (
                <label className="mt-4 flex items-start gap-2 text-xs leading-5">
                  <input type="checkbox" checked={confirmPartial} onChange={(e) => setConfirmPartial(e.target.checked)} className="mt-1" />
                  I understand only the {duplicateInfo.fresh.length} valid new trade(s) will import; listed rows will not.
                </label>
              ) : null}
              <button type="button" onClick={importPreview}
                className="mt-4 w-full bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">
                Import {duplicateInfo.fresh.length} trade(s)
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><BookOpenCheck className="h-4 w-4 text-[#1ad96b]" />
            {dataset === 'sample' ? 'Sample trades' : 'Your completed trades'}</p>
          <div className="mt-4 space-y-2">
            {sorted.map((t) => {
              const net = netPnl(t); const r = rMultiple(t);
              return (
                <button key={t.id} type="button" onClick={() => setSelectedId(t.id)} aria-pressed={selected?.id === t.id}
                  className={`w-full border px-4 py-3 text-left ${selected?.id === t.id ? 'border-[#1ad96b] bg-[#0a1f11]' : 'border-[#17301f] bg-[#020805] hover:border-[#245233]'}`}>
                  <span className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-semibold text-[#f4fbf0]">{t.symbol}
                      <span className="ml-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#718474]">{t.direction} · {t.source}</span>
                    </span>
                    <span className={`terminal-number text-lg font-semibold ${pnlClass(net)}`}>{money(net)}</span>
                  </span>
                  <span className="mt-1 block text-xs leading-5 text-[#8aa391]">
                    {new Date(t.entryAt).toLocaleString('en-IN')} → {new Date(t.exitAt).toLocaleString('en-IN')} ·
                    {' '}{t.quantity} qty · {t.entryPrice} → {t.exitPrice} · charges {money(t.charges)} ·
                    {' '}{Math.round(holdingMinutes(t))} min{r !== null ? ` · ${r}R` : ''} · {t.setup}
                    {t.review ? ' · reviewed' : ' · review pending'}
                  </span>
                  {t.mistakeTags.length ? <span className="mt-1 block text-xs text-[#ffb3ae]">{t.mistakeTags.join(' · ')}</span> : null}
                </button>
              );
            })}
            {!sorted.length ? (
              <p className="border border-[#17301f] bg-[#020805] px-4 py-8 text-center text-sm text-[#8aa391]">
                No trades in this dataset yet. Add one manually, import CSV, or open Sample data to see the mirror working.
              </p>
            ) : null}
          </div>
        </div>

        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label">60-second review</p>
          {selected ? (
            <>
              <h2 className="mt-3 text-2xl font-semibold text-[#f4fbf0]">{selected.symbol}</h2>
              <p className="mt-1 text-sm text-[#8aa391]">
                Net <span className={pnlClass(netPnl(selected))}>{money(netPnl(selected))}</span> ·
                entry {toLocalInput(selected.entryAt).replace('T', ' ')} · exit {toLocalInput(selected.exitAt).replace('T', ' ')}
              </p>
              <div className="mt-5 grid gap-4">
                <Field label="Followed plan?"><select className={inputClass} value={review.followedPlan} onChange={(e) => setReview({ ...review, followedPlan: e.target.value })}>
                  <option value="yes">Yes</option><option value="no">No</option><option value="unknown">Unknown</option></select></Field>
                <Field label="Exit reason"><input className={inputClass} value={review.exitReason} onChange={(e) => setReview({ ...review, exitReason: e.target.value })} placeholder="Target / stop / time / emotion" /></Field>
                <Field label="Mistake"><input className={inputClass} value={review.mistake} onChange={(e) => setReview({ ...review, mistake: e.target.value })} /></Field>
                <Field label="Lesson"><textarea className={inputClass} rows={3} value={review.lesson} onChange={(e) => setReview({ ...review, lesson: e.target.value })} /></Field>
                <Field label="Process rating 1–5"><select className={inputClass} value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}</select></Field>
              </div>
              <button type="button" onClick={saveReview} className="mt-5 w-full bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Save review</button>
              <button type="button" onClick={deleteSelected}
                className="mt-3 inline-flex w-full items-center justify-center gap-2 border border-[#5c211d] px-5 py-3 text-sm text-[#ffb3ae]">
                <Trash2 className="h-4 w-4" /> Delete this entry
              </button>
            </>
          ) : <p className="mt-3 text-sm leading-6 text-[#8aa391]">Select a trade to review it.</p>}

          <div className="mt-8 border-t border-[#17301f] pt-5">
            <p className="terminal-label">Your data controls</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={() => download('stocksense-journal.json', JSON.stringify(trades, null, 2), 'application/json')}
                className="inline-flex items-center gap-2 border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc]"><Download className="h-4 w-4" /> Export JSON</button>
              <button type="button" onClick={() => download('stocksense-journal.csv', tradesToCsv(trades), 'text/csv')}
                className="inline-flex items-center gap-2 border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc]"><Download className="h-4 w-4" /> Export CSV</button>
              {dataset === 'sample' && !sample.length ? (
                <button type="button" onClick={() => persistSample(sampleJournalTrades())}
                  className="border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc]">Restore sample data</button>
              ) : null}
              <button type="button" onClick={clearDataset}
                className="inline-flex items-center gap-2 border border-[#5c211d] px-4 py-2.5 text-sm text-[#ffb3ae]">
                <Trash2 className="h-4 w-4" /> Delete {dataset === 'sample' ? 'sample data' : 'journal + memory'}
              </button>
            </div>
            <p className="mt-3 text-xs leading-5 text-[#718474]">
              Export before deleting. Demo deletion removes this browser&apos;s journal and hot-state memory;
              account deletion removes journal, reviews, imports and pattern memories for your user.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
