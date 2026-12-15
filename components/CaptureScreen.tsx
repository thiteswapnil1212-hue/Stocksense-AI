'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Camera, FileText, Mic, ShieldCheck } from 'lucide-react';
import { parseContractNoteText, parseHinglishJournal, parseHinglishPlan, type ParsedPlan } from '../lib/domain/capture';

const inputClass = 'w-full min-w-0 border border-[#245233] bg-[#020805] px-3 py-2.5 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]';
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="block min-w-0"><span className="terminal-label">{label}</span><span className="mt-2 block">{children}</span></label>;
}

export function CaptureScreen() {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [visionStatus, setVisionStatus] = useState('Vision runs only if the server AI provider is enabled/configured. Otherwise use manual confirm below.');
  const [text, setText] = useState('RELIANCE buy karna hai 1280 par, SL 1250, target 1340, 50 quantity');
  const [parsed, setParsed] = useState<ParsedPlan | null>(null);
  const [confirm, setConfirm] = useState({ symbol: '', direction: 'long', entryPrice: '', stopLossPrice: '', targetPrice: '', quantity: '' });
  const [docText, setDocText] = useState('');
  const [journalText, setJournalText] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const journalParsed = useMemo(() => journalText ? parseHinglishJournal(journalText) : null, [journalText]);
  const docParsed = useMemo(() => docText ? parseContractNoteText(docText) : null, [docText]);

  function applyParsed(p: ParsedPlan) {
    setParsed(p);
    setConfirm({
      symbol: p.symbol ?? '', direction: p.direction ?? 'long',
      entryPrice: p.entryPrice ? String(p.entryPrice) : '',
      stopLossPrice: p.stopLossPrice ? String(p.stopLossPrice) : '',
      targetPrice: p.targetPrice ? String(p.targetPrice) : '',
      quantity: p.quantity ? String(p.quantity) : '',
    });
  }
  function onImage(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setImageName(file.name);
    setImageUrl(URL.createObjectURL(file));
    if (file.size > 1500000) { setImageData(null); setVisionStatus('Image over 1.5 MB — preview only; use manual confirm.'); return; }
    const reader = new FileReader();
    reader.onload = () => setImageData(String(reader.result));
    reader.readAsDataURL(file);
  }
  async function tryVision() {
    if (!imageData) { setVisionStatus('Choose a chart screenshot under 1.5 MB first.'); return; }
    setVisionStatus('Asking vision provider to extract fields for your confirmation…');
    try {
      const res = await fetch('/api/capture/extract', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageDataUrl: imageData }),
      });
      const payload = await res.json() as { error?: string; extracted?: ParsedPlan };
      if (!res.ok || !payload.extracted) throw new Error(payload.error ?? 'Vision extraction unavailable.');
      applyParsed(payload.extracted);
      setVisionStatus('Vision extraction ready below — confirm every field. Nothing was saved.');
    } catch (err) {
      setVisionStatus(`${err instanceof Error ? err.message : 'Vision unavailable.'} Manual confirm remains available.`);
    }
  }
  async function onDocFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (/\.(csv|txt|md)$/i.test(file.name)) {
      setDocText(await file.text());
      setNotice(`Loaded ${file.name} as text — parse attempt below, confirm before saving.`);
    } else {
      setNotice(`${file.name}: PDF/image contract notes need vision/OCR when enabled. Paste text or use manual confirm.`);
    }
  }
  function startVoice() {
    const Recognition = (window as unknown as { webkitSpeechRecognition?: new () => {
      lang: string; interimResults: boolean;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      onerror: (() => void) | null; start: () => void;
    } }).webkitSpeechRecognition;
    if (!Recognition) { setNotice('Speech recognition is not available in this browser — type Hinglish instead.'); return; }
    const rec = new Recognition(); rec.lang = 'hi-IN'; rec.interimResults = false;
    rec.onresult = (e) => {
      const transcript = e.results[0][0].transcript;
      setText(transcript); applyParsed(parseHinglishPlan(transcript));
      setNotice('Voice transcribed — confirm fields below. Nothing was saved.');
    };
    rec.onerror = () => setNotice('Voice recognition failed — typed fallback is ready.');
    rec.start(); setNotice('Listening… speak your plan in Hindi/Hinglish.');
  }
  function saveDraft() {
    if (!confirm.symbol.trim() || !confirm.entryPrice || !confirm.stopLossPrice || !confirm.quantity) {
      setNotice('Confirm symbol, entry, stop-loss and quantity before saving the draft.'); return;
    }
    const key = 'stocksense-demo-capture-drafts';
    const existing = JSON.parse(window.localStorage.getItem(key) ?? '[]') as unknown[];
    const draft = { ...confirm, savedAt: new Date().toISOString(), source: 'capture-confirm' };
    window.localStorage.setItem(key, JSON.stringify([draft, ...existing].slice(0, 20)));
    setNotice(`Confirmed draft saved locally for ${confirm.symbol.toUpperCase()}. Open Trade Check to run the guardrail — capture never places orders.`);
  }
  function saveJournalDraft() {
    if (!journalText.trim()) return;
    const key = 'stocksense-demo-journal-drafts';
    const existing = JSON.parse(window.localStorage.getItem(key) ?? '[]') as unknown[];
    window.localStorage.setItem(key, JSON.stringify([
      { text: journalText, parsed: journalParsed, savedAt: new Date().toISOString() }, ...existing,
    ].slice(0, 20)));
    setNotice('Journal note draft saved locally. Add the completed trade in Journal to attach it to evidence.');
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <header className="border-b border-[#17301f] pb-8">
        <p className="terminal-label text-[#1ad96b]">Phase 5 · Multimodal capture</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">Faster input.<br /><span className="text-[#8aa391]">Same confirmation.</span></h1>
        <p className="mt-4 max-w-3xl text-sm leading-6 text-[#a8b8aa]">
          Chart screenshot, contract-note text, voice or Hinglish typing only fill a form.
          Extraction is never auto-saved and a chart is never used for prediction.
        </p>
        {notice ? <p className="mt-4 border border-[#245233] bg-[#07140b] px-4 py-3 text-sm text-[#b7e8c6]">{notice}</p> : null}
      </header>

      <section className="mt-6 grid gap-6 xl:grid-cols-2">
        <div className="terminal-panel p-5 sm:p-6">
          <p className="terminal-label flex items-center gap-2"><Camera className="h-4 w-4 text-[#1ad96b]" /> Chart screenshot</p>
          <label className="mt-4 block cursor-pointer border border-dashed border-[#245233] bg-[#020805] px-4 py-6 text-center text-sm text-[#dce8dc]">
            {imageName || 'Choose chart screenshot'}
            <input type="file" accept="image/*" className="sr-only" onChange={onImage} />
          </label>
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl} alt="Uploaded chart preview" className="mt-4 max-h-72 w-full border border-[#17301f] object-contain" />
          ) : null}
          <button type="button" onClick={tryVision} className="mt-4 border border-[#245233] px-5 py-3 text-sm font-semibold text-[#dce8dc]">Try vision extraction</button>
          <p className="mt-3 text-xs leading-5 text-[#8aa391]">{visionStatus}</p>

          <p className="terminal-label mt-8 flex items-center gap-2"><FileText className="h-4 w-4 text-[#1ad96b]" /> Contract note / document</p>
          <label className="mt-3 block cursor-pointer border border-dashed border-[#245233] bg-[#020805] px-4 py-4 text-center text-sm text-[#dce8dc]">
            Load CSV/text contract note<input type="file" accept=".csv,.txt,.md,.pdf,image/*" className="sr-only" onChange={onDocFile} />
          </label>
          <textarea className={`${inputClass} mt-3`} rows={4} value={docText} onChange={(e) => setDocText(e.target.value)} placeholder="…or paste contract-note text" />
          {docParsed ? (
            <div className="mt-3 border border-[#245233] bg-[#020805] p-4 text-sm leading-6 text-[#a8b8aa]">
              <p>Parse attempt: {docParsed.symbol ?? 'symbol ?'} · entry {docParsed.entryPrice ?? '?'} · qty {docParsed.quantity ?? '?'} · charges {docParsed.charges ?? '?'} · date {docParsed.tradeDate ?? '?'}</p>
              <p className="text-xs text-[#718474]">{docParsed.note}</p>
              <button type="button" onClick={() => applyParsed(docParsed)} className="mt-3 border border-[#245233] px-4 py-2 text-sm text-[#dce8dc]">Send to confirm form</button>
            </div>
          ) : null}
        </div>

        <div className="space-y-6">
          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><Mic className="h-4 w-4 text-[#1ad96b]" /> Voice / Hinglish plan</p>
            <textarea className={`${inputClass} mt-4`} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={startVoice} className="border border-[#245233] px-4 py-2.5 text-sm text-[#dce8dc]">Speak plan</button>
              <button type="button" onClick={() => applyParsed(parseHinglishPlan(text))} className="bg-[#1ad96b] px-4 py-2.5 text-sm font-semibold text-[#03130a]">Parse text</button>
            </div>
            {parsed ? <p className="mt-3 text-xs text-[#8aa391]">Matched: {parsed.matched.join(', ') || 'nothing'} · confidence {Math.round(parsed.confidence * 100)}% — confirm below.</p> : null}
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Field label="Symbol"><input className={inputClass} value={confirm.symbol} onChange={(e) => setConfirm({ ...confirm, symbol: e.target.value })} /></Field>
              <Field label="Direction"><select className={inputClass} value={confirm.direction} onChange={(e) => setConfirm({ ...confirm, direction: e.target.value })}><option value="long">Long</option><option value="short">Short</option></select></Field>
              <Field label="Entry"><input type="number" className={inputClass} value={confirm.entryPrice} onChange={(e) => setConfirm({ ...confirm, entryPrice: e.target.value })} /></Field>
              <Field label="Stop-loss"><input type="number" className={inputClass} value={confirm.stopLossPrice} onChange={(e) => setConfirm({ ...confirm, stopLossPrice: e.target.value })} /></Field>
              <Field label="Target"><input type="number" className={inputClass} value={confirm.targetPrice} onChange={(e) => setConfirm({ ...confirm, targetPrice: e.target.value })} /></Field>
              <Field label="Quantity"><input type="number" className={inputClass} value={confirm.quantity} onChange={(e) => setConfirm({ ...confirm, quantity: e.target.value })} /></Field>
            </div>
            <button type="button" onClick={saveDraft} className="mt-5 w-full bg-[#1ad96b] px-5 py-3 text-sm font-semibold text-[#03130a]">Confirm and save draft</button>
            <Link href="/trade-check" className="mt-3 block text-center text-sm text-[#1ad96b]">Open Trade Check guardrail →</Link>
          </div>
          <div className="terminal-panel p-5 sm:p-6">
            <p className="terminal-label flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-[#1ad96b]" /> Hinglish journal note</p>
            <textarea className={`${inputClass} mt-4`} rows={3} value={journalText} onChange={(e) => setJournalText(e.target.value)}
              placeholder="INFY me loss ke baad revenge trade liya, gussa tha. Lesson: cooling timer follow karna hai" />
            {journalParsed ? (
              <p className="mt-3 text-sm leading-6 text-[#a8b8aa]">
                Symbol {journalParsed.symbol ?? '?'} · emotion {journalParsed.emotion ?? 'unknown'} ·
                mistakes {journalParsed.mistakeTags.join(', ') || 'none detected'}
                {journalParsed.lesson ? ` · lesson: ${journalParsed.lesson}` : ''}
              </p>
            ) : null}
            <button type="button" onClick={saveJournalDraft} className="mt-4 border border-[#245233] px-5 py-3 text-sm font-semibold text-[#dce8dc]">Save journal draft</button>
          </div>
        </div>
      </section>
    </div>
  );
}
