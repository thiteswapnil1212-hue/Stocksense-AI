const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export interface FilingDocument {
  id: string; title: string; company: string; source: string; publishedAt: string;
  text: string; origin: 'sample' | 'user';
}
export interface Citation {
  documentId: string; title: string; company: string; source: string;
  publishedAt: string; chunk: string; score: number;
}
export const SAMPLE_FILINGS: FilingDocument[] = [
  { id: 'sample-rel-1', title: 'Sample quarterly update', company: 'RELIANCE',
    source: 'SAMPLE corpus (not a real filing)', publishedAt: '2026-10-18',
    origin: 'sample',
    text: 'Sample text: energy segment revenue grew while retail margins stayed flat. Management said capital expenditure will focus on new energy projects. Debt levels were described as stable. This is demonstration data, not a real Reliance filing.' },
  { id: 'sample-rel-2', title: 'Sample promoter disclosure', company: 'RELIANCE',
    source: 'SAMPLE corpus (not a real filing)', publishedAt: '2026-09-02',
    origin: 'sample',
    text: 'Sample text: promoter holding was unchanged in the quarter and no shares were pledged according to this demonstration disclosure. Related party transactions were listed in the annexure.' },
  { id: 'sample-tcs-1', title: 'Sample results summary', company: 'TCS',
    source: 'SAMPLE corpus (not a real filing)', publishedAt: '2026-10-10',
    origin: 'sample',
    text: 'Sample text: order book improved in banking and retail verticals. Operating margin expanded slightly due to utilisation. Management cautioned that discretionary spending remains slow in North America.' },
  { id: 'sample-group-1', title: 'Sample group structure note', company: 'EXAMPLE GROUP',
    source: 'SAMPLE corpus (not a real filing)', publishedAt: '2026-08-15',
    origin: 'sample',
    text: 'Sample text: Example Group promoter family also controls Example Finance and Example Infra. Example Finance reported rising pledges by a promoter entity, while Example Infra won a highway contract.' },
];
export function chunkText(text: string, size = 420): string[] {
  const clean = text.replace(/\s+/g, ' ').trim(); if (!clean) return [];
  const chunks: string[] = [];
  for (let i = 0; i < clean.length; i += size) chunks.push(clean.slice(i, i + size));
  return chunks;
}
const STOP = new Set('the a an and or of to in is was were for on with as by at from this that it its are be'.split(' '));
export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
}
/** Hybrid keyword + TF-IDF cosine ("vector-style") local search. No external embeddings. */
export function searchFilings(
  docs: FilingDocument[], question: string,
  opts: { asOf?: string; company?: string; limit?: number } = {},
): { answer: string; citations: Citation[]; abstained: boolean } {
  const qTokens = tokenize(question);
  const eligible = docs.filter((d) =>
    (!opts.asOf || d.publishedAt <= opts.asOf) &&
    (!opts.company || d.company.toUpperCase() === opts.company.toUpperCase()));
  const chunks = eligible.flatMap((d) => chunkText(d.text).map((chunk) => ({ doc: d, chunk })));
  if (!qTokens.length || !chunks.length)
    return { answer: 'No evidence available in the loaded documents for this question.', citations: [], abstained: true };
  const df = new Map<string, number>();
  const chunkTokens = chunks.map((c) => tokenize(c.chunk));
  for (const toks of chunkTokens) for (const t of new Set(toks)) df.set(t, (df.get(t) ?? 0) + 1);
  const idf = (t: string) => Math.log(1 + chunks.length / (1 + (df.get(t) ?? 0)));
  const qVec = new Map(qTokens.map((t) => [t, idf(t)]));
  const qNorm = Math.sqrt([...qVec.values()].reduce((a, v) => a + v * v, 0)) || 1;
  const scored = chunks.map((c, i) => {
    const tf = new Map<string, number>();
    for (const t of chunkTokens[i]) tf.set(t, (tf.get(t) ?? 0) + 1);
    let dot = 0; let norm = 0;
    for (const [t, count] of tf) {
      const w = (1 + Math.log(count)) * idf(t); norm += w * w;
      if (qVec.has(t)) dot += w * (qVec.get(t) ?? 0);
    }
    const cosine = dot / ((Math.sqrt(norm) || 1) * qNorm);
    const keywordHits = qTokens.filter((t) => tf.has(t)).length / qTokens.length;
    return { ...c, score: r2(cosine * 0.7 + keywordHits * 0.3) };
  }).filter((c) => c.score >= 0.12).sort((a, b) => b.score - a.score).slice(0, opts.limit ?? 4);
  if (!scored.length)
    return { answer: 'No evidence available in the loaded documents for this question. Add the filing text or rephrase — StockSense will not guess.', citations: [], abstained: true };
  const citations: Citation[] = scored.map((c) => ({
    documentId: c.doc.id, title: c.doc.title, company: c.doc.company,
    source: c.doc.source, publishedAt: c.doc.publishedAt, chunk: c.chunk, score: c.score,
  }));
  const answer = citations.map((c, i) =>
    `[${i + 1}] ${c.chunk} (${c.company}, ${c.publishedAt}, ${c.source})`).join('\n\n');
  return { answer, citations, abstained: false };
}
/* Knowledge-graph style relationships from sample/extracted entities */
export interface GraphEdge { from: string; relation: string; to: string; evidence: string }
export function sampleKnowledgeGraph(): GraphEdge[] {
  return [
    { from: 'Example Group promoters', relation: 'control', to: 'Example Finance', evidence: 'Sample group structure note, 2026-08-15' },
    { from: 'Example Group promoters', relation: 'control', to: 'Example Infra', evidence: 'Sample group structure note, 2026-08-15' },
    { from: 'Promoter entity', relation: 'pledged shares in', to: 'Example Finance', evidence: 'Sample group structure note, 2026-08-15' },
    { from: 'RELIANCE promoters', relation: 'holding unchanged in', to: 'RELIANCE', evidence: 'Sample promoter disclosure, 2026-09-02' },
  ];
}
export function extractEntities(text: string): string[] {
  const matches = text.match(/\b[A-Z][A-Za-z]+(?:\s[A-Z][A-Za-z]+){0,2}\b/g) ?? [];
  return [...new Set(matches)].slice(0, 20);
}
/* Portfolio X-Ray */
export interface Holding {
  id: string; symbol: string; sector: string; quantity: number;
  avgPrice: number; currentPrice: number; source: 'manual' | 'import' | 'sample';
  fundOverlapPct?: number;
}
export function portfolioXray(holdings: Holding[], targetEquityPct = 70) {
  const rows = holdings.map((h) => ({ ...h, value: r2(h.quantity * h.currentPrice),
    pnl: r2((h.currentPrice - h.avgPrice) * h.quantity) }));
  const total = r2(rows.reduce((a, h) => a + h.value, 0));
  const withWeight = rows.map((h) => ({ ...h, weightPct: total ? r2(h.value / total * 100) : 0 }))
    .sort((a, b) => b.weightPct - a.weightPct);
  const sectors = new Map<string, number>();
  for (const h of withWeight) sectors.set(h.sector, (sectors.get(h.sector) ?? 0) + h.weightPct);
  const hhi = r2(withWeight.reduce((a, h) => a + (h.weightPct / 100) ** 2, 0));
  const warnings: string[] = [];
  for (const h of withWeight) {
    if (h.weightPct > 25) warnings.push(`${h.symbol} is ${h.weightPct}% of the portfolio — single-stock concentration.`);
    if ((h.fundOverlapPct ?? 0) > 5) warnings.push(`${h.symbol} also appears via mutual funds (~${h.fundOverlapPct}% indirect) — overlap double-counts exposure.`);
  }
  for (const [sector, pct] of sectors) if (pct > 40) warnings.push(`${sector} sector is ${r2(pct)}% — sector concentration.`);
  const equityPct = total ? 100 : 0;
  return { total, holdings: withWeight,
    sectors: [...sectors.entries()].map(([sector, pct]) => ({ sector, pct: r2(pct) })).sort((a, b) => b.pct - a.pct),
    hhi, concentration: hhi > 0.25 ? 'High' : hhi > 0.15 ? 'Moderate' : 'Diversified',
    driftPct: r2(equityPct - targetEquityPct), targetEquityPct, warnings };
}
export const SAMPLE_HOLDINGS: Holding[] = [
  { id: 'sample-h1', symbol: 'RELIANCE', sector: 'Energy', quantity: 60, avgPrice: 1180, currentPrice: 1284, source: 'sample', fundOverlapPct: 6 },
  { id: 'sample-h2', symbol: 'TCS', sector: 'IT', quantity: 25, avgPrice: 3900, currentPrice: 4100, source: 'sample' },
  { id: 'sample-h3', symbol: 'HDFCBANK', sector: 'Banking', quantity: 80, avgPrice: 1600, currentPrice: 1740, source: 'sample', fundOverlapPct: 8 },
  { id: 'sample-h4', symbol: 'INFY', sector: 'IT', quantity: 40, avgPrice: 1700, currentPrice: 1820, source: 'sample' },
];
