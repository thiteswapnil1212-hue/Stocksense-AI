export interface ParsedPlan {
  symbol?: string; direction?: 'long' | 'short'; entryPrice?: number;
  stopLossPrice?: number; targetPrice?: number; quantity?: number;
  confidence: number; matched: string[]; raw: string;
}
const numAfter = (text: string, patterns: RegExp[]): number | undefined => {
  for (const p of patterns) { const m = text.match(p); if (m) return Number(m[1].replace(/,/g, '')); }
  return undefined;
};
/** Hinglish/English plan parser. Extraction only — user must confirm before save. */
export function parseHinglishPlan(raw: string): ParsedPlan {
  const text = raw.trim(); const lower = text.toLowerCase(); const matched: string[] = [];
  const symbolMatch = text.match(/\b([A-Z][A-Z0-9.&-]{1,14})\b/);
  const symbol = symbolMatch && !['SL','CE','PE','RS'].includes(symbolMatch[1]) ? symbolMatch[1] : undefined;
  if (symbol) matched.push('symbol');
  const direction = /\b(short|sell|bech|bechna)\b/.test(lower) ? 'short'
    : /\b(long|buy|kharid|kharidna|lena)\b/.test(lower) ? 'long' : undefined;
  if (direction) matched.push('direction');
  const entryPrice = numAfter(lower, [
    /(?:entry|@)\s*(?:at|par|pe|:)?\s*(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/,
    /([\d,]+(?:\.\d+)?)\s*(?:par|pe)\b/,
    /\bat\s+(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/,
    /(?:buy|kharid\w*|lena)\s+(?:at\s+)?([\d,]+(?:\.\d+)?)/,
  ]);
  if (entryPrice) matched.push('entry');
  const stopLossPrice = numAfter(lower, [
    /(?:stop\s*loss|stoploss|sl|stop)\s*(?:at|par|pe|:)?\s*(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/,
  ]);
  if (stopLossPrice) matched.push('stop-loss');
  const targetPrice = numAfter(lower, [
    /(?:target|tgt|tp)\s*(?:at|par|pe|:)?\s*(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)/,
  ]);
  if (targetPrice) matched.push('target');
  const quantity = numAfter(lower, [
    /([\d,]+)\s*(?:quantity|qty|shares?|share|lot|lots)\b/,
    /(?:quantity|qty)\s*(?:is|:)?\s*([\d,]+)/,
  ]);
  if (quantity) matched.push('quantity');
  return { symbol, direction, entryPrice, stopLossPrice, targetPrice, quantity,
    confidence: Math.round((matched.length / 6) * 100) / 100, matched, raw };
}
export interface ParsedJournalNote {
  symbol?: string; emotion?: string; mistakeTags: string[]; lesson?: string; raw: string;
}
export function parseHinglishJournal(raw: string): ParsedJournalNote {
  const lower = raw.toLowerCase();
  const symbol = raw.match(/\b([A-Z][A-Z0-9.&-]{1,14})\b/)?.[1];
  const emotion = /gussa|frustrat|revenge|badla/.test(lower) ? 'frustrated'
    : /darr|fear|panic/.test(lower) ? 'fearful'
    : /lalach|greed|fomo/.test(lower) ? 'greedy'
    : /shaant|calm|plan ke hisaab/.test(lower) ? 'calm' : undefined;
  const mistakeTags: string[] = [];
  if (/revenge|badla|loss ke baad/.test(lower)) mistakeTags.push('revenge trade');
  if (/jaldi|early exit|darr ke maare/.test(lower)) mistakeTags.push('early exit');
  if (/stop\s*loss (nahi|nhi)|sl (nahi|nhi)|bina stop/.test(lower)) mistakeTags.push('no stop-loss');
  if (/size bada|quantity badha|double/.test(lower)) mistakeTags.push('size escalation');
  if (/plan (toda|break|follow nahi)/.test(lower)) mistakeTags.push('broke plan');
  const lessonMatch = raw.match(/(?:lesson|seekha|next time|agli baar)[:\s]+(.+)/i);
  return { symbol, emotion, mistakeTags, lesson: lessonMatch?.[1]?.trim(), raw };
}
/** Contract-note / document text parse attempt. Returns fields for manual confirmation. */
export function parseContractNoteText(raw: string) {
  const plan = parseHinglishPlan(raw);
  const charges = numAfter(raw.toLowerCase(), [
    /(?:total charges|charges|brokerage and taxes)\s*(?:rs\.?|₹|:)?\s*([\d,]+(?:\.\d+)?)/,
  ]);
  const tradeDate = raw.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[-/]\d{1,2}[-/]\d{4})\b/)?.[1];
  return { ...plan, charges, tradeDate,
    note: 'Parse attempt only — confirm every field before saving. PDF/image OCR needs the vision provider when enabled.' };
}
