'use client';

import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import {
  ResponsiveContainer,
  Area,
  AreaChart,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { Search, ExternalLink, TrendingUp, Activity, CalendarDays } from 'lucide-react';
import type {
  SearchSuggestion,
  StockCandle,
  StockNewsItem,
  StockQuote,
} from '../lib/types';
import { Loader, StockDataSkeleton, NewsListSkeleton, SnapshotSkeleton } from './Loader';

const formatMarketCap = (value?: number) => {
  if (!value) return 'N/A';
  if (value > 1e12) return `${(value / 1e12).toFixed(2)}T`;
  if (value > 1e9) return `${(value / 1e9).toFixed(2)}B`;
  if (value > 1e6) return `${(value / 1e6).toFixed(2)}M`;
  return value.toLocaleString();
};

const formatPercent = (value?: number) => {
  if (value == null) return 'N/A';
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
};

const formatDividendYield = (value?: number) => {
  if (value == null) return 'N/A';
  // The API returns dividend yield as a decimal fraction (0.0032 = 0.32%).
  return `${(value * 100).toFixed(2)}%`;
};

const priceTrendColor = (value?: number) => {
  if (value == null) return 'text-slate-300';
  return value >= 0 ? 'text-emerald-300' : 'text-rose-300';
};

function isAbortError(error: unknown) {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function StockSearchPanel() {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(-1);
  const [selectedSymbol, setSelectedSymbol] = useState<string | null>(null);
  const [quote, setQuote] = useState<StockQuote | null>(null);
  const [candles, setCandles] = useState<StockCandle[]>([]);
  const [news, setNews] = useState<StockNewsItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newsError, setNewsError] = useState<string | null>(null);

  useEffect(() => {
    const trimmedQuery = query.trim();

    // Selecting a suggestion rewrites the input to "SYMBOL - Company".
    // Do not immediately search that display string again.
    if (
      !trimmedQuery ||
      (selectedSymbol && trimmedQuery.startsWith(`${selectedSymbol} - `))
    ) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(async () => {
      setSearching(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}`,
          { signal: controller.signal }
        );
        const payload = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(payload?.error || 'Search failed');
        }

        setSuggestions(payload?.suggestions ?? []);
        setSelectedIndex(-1);
      } catch (e: unknown) {
        if (isAbortError(e)) return;

        setError(
          e instanceof Error ? e.message : 'Unable to fetch suggestions'
        );
        setSuggestions([]);
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, selectedSymbol]);

  useEffect(() => {
    if (!selectedSymbol) return;

    const controller = new AbortController();

    const loadStock = async () => {
      setLoading(true);
      setError(null);
      setNewsError(null);
      setQuote(null);
      setCandles([]);
      setNews([]);

      try {
        const encodedSymbol = encodeURIComponent(selectedSymbol);
        const [stockRes, newsRes] = await Promise.all([
          fetch(`/api/stocks/${encodedSymbol}`, {
            signal: controller.signal,
          }),
          fetch(`/api/stocks/${encodedSymbol}/news`, {
            signal: controller.signal,
          }),
        ]);

        const [stockPayload, newsPayload] = await Promise.all([
          stockRes.json().catch(() => null),
          newsRes.json().catch(() => null),
        ]);

        if (!stockRes.ok) {
          throw new Error(
            stockPayload?.error ||
              `Stock API returned status ${stockRes.status}`
          );
        }

        setQuote(stockPayload?.quote ?? null);
        setCandles(stockPayload?.candles ?? []);

        if (newsRes.ok) {
          setNews(newsPayload?.news ?? []);
        } else {
          setNews([]);
          setNewsError(
            newsPayload?.error || 'Unable to load headlines right now.'
          );
        }

        setSelectedIndex(-1);
      } catch (e: unknown) {
        if (isAbortError(e)) return;

        setQuote(null);
        setCandles([]);
        setNews([]);
        setError(
          e instanceof Error
            ? e.message
            : 'Unable to load stock details right now.'
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    loadStock();

    return () => controller.abort();
  }, [selectedSymbol]);

  const handleSelect = (suggestion: SearchSuggestion) => {
    setSelectedSymbol(suggestion.symbol);
    setQuery(`${suggestion.symbol} - ${suggestion.name}`);
    setSuggestions([]);
    setSelectedIndex(-1);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!suggestions.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((prev) =>
        Math.min(prev + 1, suggestions.length - 1)
      );
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((prev) => Math.max(prev - 1, -1));
    }

    if (event.key === 'Enter') {
      if (selectedIndex >= 0 && selectedIndex < suggestions.length) {
        event.preventDefault();
        handleSelect(suggestions[selectedIndex]);
      }
    }

    if (event.key === 'Escape') {
      setSuggestions([]);
      setSelectedIndex(-1);
    }
  };

  const chartData = useMemo(
    () =>
      candles
        .filter((candle) => candle.close !== null)
        .map((candle) => ({
          date: new Date(candle.timestamp).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          }),
          close: candle.close as number,
        })),
    [candles]
  );

  return (
    <section className="mx-auto w-full max-w-7xl px-0 py-4 sm:py-6">
      <div className="grid min-w-0 gap-8 2xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.75fr)]">
        <div className="min-w-0 space-y-6">
          <div className="glass-card relative z-30 p-5 sm:p-6 md:p-8">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                  Search stocks
                </p>

                <h2 className="mt-3 text-3xl font-semibold text-white">
                  Find ticker data instantly.
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
                  Start typing a company or symbol, pick the suggestion, and
                  review price charts, key metrics, and latest headlines.
                </p>
              </div>
            </div>

            <div className="relative mt-8">
              <div className="flex items-center gap-3 rounded-3xl border border-white/10 bg-slate-950/60 px-4 py-3 shadow-xl shadow-slate-950/20 focus-within:border-sky-400">
                <Search className="h-5 w-5 text-slate-400" />

                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelectedSymbol(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Search by symbol, company name, or ETF"
                  className="min-w-0 flex-1 bg-transparent text-white outline-none placeholder:text-slate-500"
                  aria-label="Stock search"
                />
              </div>

              {suggestions.length > 0 && (
                <div
                  className="absolute left-0 right-0 z-[100] mt-2 max-h-80 overflow-y-auto rounded-3xl border border-slate-700 bg-slate-950 shadow-2xl shadow-slate-950/60"
                >
                  {suggestions.map((item, index) => (
                    <button
                      key={`${item.symbol}-${index}`}
                      type="button"
                      onClick={() => handleSelect(item)}
                      className={`flex w-full items-center justify-between gap-3 border-b border-slate-900 px-4 py-4 text-left transition hover:bg-white/5 ${
                        index === selectedIndex ? 'bg-slate-900/80' : ''
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {item.symbol}
                        </p>

                        <p className="mt-1 text-sm text-slate-400">
                          {item.name}
                        </p>
                      </div>

                      <p className="text-xs uppercase tracking-[0.24em] text-slate-500">
                        {item.exchange ?? 'N/A'}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {searching && !suggestions.length && (
                <div className="mt-3 flex items-center gap-3 px-1">
                  <Loader size="sm" />

                  <span className="shrink-0 text-right text-[10px] uppercase tracking-[0.16em] text-slate-500">
                    Searching symbols
                  </span>
                </div>
              )}
            </div>
          </div>

          {error ? (
            <div className="glass-card rounded-3xl border border-rose-500/20 bg-rose-500/10 p-6 text-rose-100">
              <p className="text-sm font-semibold">{error}</p>

              <p className="mt-2 text-sm text-slate-300">
                Try a different ticker or refresh the page.
              </p>
            </div>
          ) : null}

          <div className="relative z-0 grid min-w-0 gap-6 2xl:grid-cols-[minmax(0,1fr)_340px]">
            <div className="glass-card min-w-0 p-5 sm:p-6 md:p-8">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                    Selected company
                  </p>

                  <h3 className="mt-3 break-words text-2xl font-semibold text-white">
                    {quote?.longName ||
                      quote?.shortName ||
                      'Search a symbol to start'}
                  </h3>

                  <p className="mt-1 text-sm text-slate-400">
                    {quote?.symbol ?? ''}
                  </p>
                </div>

                <div className="inline-flex max-w-full shrink-0 items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-[11px] uppercase tracking-[0.16em] text-slate-300">
                  <CalendarDays className="h-4 w-4 text-slate-300" />
                  Market data updated dynamically
                </div>
              </div>

              <div className="mt-8 min-h-[320px]">
                {loading ? (
                  <StockDataSkeleton />
                ) : quote ? (
                  <div className="space-y-8">
                    <div className="grid min-w-0 gap-4 md:grid-cols-3">
                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          Price
                        </p>

                        <p className="mt-3 break-words text-2xl font-semibold text-white xl:text-3xl">
                          {quote.regularMarketPrice?.toLocaleString('en-US', {
                            style: 'currency',
                            currency: quote.currency ?? 'USD',
                          }) ?? 'N/A'}
                        </p>

                        <p
                          className={`mt-2 text-sm ${priceTrendColor(
                            quote.regularMarketChangePercent
                          )}`}
                        >
                          {formatPercent(quote.regularMarketChangePercent)}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          Market cap
                        </p>

                        <p className="mt-3 break-words text-xl font-semibold text-white">
                          {formatMarketCap(quote.marketCap)}
                        </p>

                        <p className="mt-2 text-sm text-slate-400">
                          {quote.exchangeName ?? 'Exchange'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          Valuation
                        </p>

                        <p className="mt-3 break-words text-xl font-semibold text-white">
                          {quote.trailingPE?.toFixed(2) ?? 'N/A'}
                        </p>

                        <p className="mt-2 text-sm text-slate-400">
                          P/E ratio
                        </p>
                      </div>
                    </div>

                    <div className="grid min-w-0 gap-4 md:grid-cols-3">
                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          Day range
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-white">
                          {quote.dayLow ?? 'N/A'} - {quote.dayHigh ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          52w range
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-white">
                          {quote.fiftyTwoWeekLow ?? 'N/A'} -{' '}
                          {quote.fiftyTwoWeekHigh ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm uppercase tracking-[0.24em] text-slate-400">
                          Volume
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-white">
                          {quote.regularMarketVolume?.toLocaleString() ?? 'N/A'}
                        </p>
                      </div>
                    </div>

                    <div className="h-[360px] rounded-[2rem] border border-white/10 bg-slate-950/85 p-5">
                      {chartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart
                            data={chartData}
                            margin={{
                              top: 10,
                              right: 8,
                              left: 0,
                              bottom: 0,
                            }}
                          >
                            <defs>
                              <linearGradient
                                id="priceGradient"
                                x1="0"
                                y1="0"
                                x2="0"
                                y2="1"
                              >
                                <stop
                                  offset="5%"
                                  stopColor="#38bdf8"
                                  stopOpacity={0.8}
                                />

                                <stop
                                  offset="95%"
                                  stopColor="#38bdf8"
                                  stopOpacity={0.08}
                                />
                              </linearGradient>
                            </defs>

                            <CartesianGrid
                              stroke="rgba(148,163,184,0.1)"
                              vertical={false}
                            />

                            <XAxis
                              dataKey="date"
                              tick={{
                                fill: '#94a3b8',
                                fontSize: 12,
                              }}
                              axisLine={false}
                              tickLine={false}
                            />

                            <YAxis
                              tick={{
                                fill: '#94a3b8',
                                fontSize: 12,
                              }}
                              axisLine={false}
                              tickLine={false}
                              width={56}
                            />

                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#020617',
                                borderColor:
                                  'rgba(148,163,184,0.12)',
                              }}
                              labelStyle={{ color: '#ffffff' }}
                              formatter={(value) => {
                                const numericValue = Number(value);

                                return Number.isFinite(numericValue)
                                  ? `$${numericValue.toFixed(2)}`
                                  : 'N/A';
                              }}
                            />

                            <Area
                              type="monotone"
                              dataKey="close"
                              stroke="#38bdf8"
                              fillOpacity={1}
                              fill="url(#priceGradient)"
                              strokeWidth={3}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-500">
                          Price history not available.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[320px] items-center justify-center text-slate-400">
                    Search to view stock intelligence.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="glass-card p-6 sm:p-8">
                <div className="flex items-center gap-3 text-slate-300">
                  <TrendingUp className="h-5 w-5 text-sky-300" />

                  <p className="text-sm uppercase tracking-[0.28em]">
                    Stock snapshot
                  </p>
                </div>

                <div className="mt-6 grid min-w-0 gap-4 min-[460px]:grid-cols-2">
                  {loading ? (
                    <div className="min-[460px]:col-span-2">
                      <SnapshotSkeleton />
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm text-slate-400">
                          Previous close
                        </p>

                        <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                          {quote?.previousClose?.toLocaleString('en-US', {
                            style: 'currency',
                            currency: quote?.currency ?? 'USD',
                          }) ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm text-slate-400">
                          Dividend yield
                        </p>

                        <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                          {formatDividendYield(quote?.dividendYield)}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm text-slate-400">Sector</p>

                        <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                          {quote?.sector ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                        <p className="text-sm text-slate-400">Industry</p>

                        <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                          {quote?.industry ?? 'N/A'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="glass-card p-6 sm:p-8">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                      Latest headlines
                    </p>

                    <h3 className="mt-3 text-xl font-semibold text-white">
                      News for {quote?.symbol ?? 'your stock'}
                    </h3>
                  </div>

                  <ExternalLink className="h-5 w-5 text-slate-300" />
                </div>

                <div className="mt-6 space-y-4">
                  {loading ? (
                    <NewsListSkeleton />
                  ) : news.length ? (
                    news.slice(0, 5).map((item) => (
                      <a
                        key={item.id}
                        href={item.link}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-3xl border border-white/10 bg-slate-950/55 p-4 transition hover:border-sky-400/30 hover:bg-slate-950/80"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 break-words font-semibold text-white">
                            {item.title}
                          </p>

                          <span className="shrink-0 text-right text-[10px] uppercase tracking-[0.16em] text-slate-500">
                            {item.publisher ?? item.provider ?? 'News'}
                          </span>
                        </div>

                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          {item.summary ??
                            'Read the latest market commentary and updates.'}
                        </p>
                      </a>
                    ))
                  ) : (
                    <div className="text-slate-500">
                      {newsError ??
                        'No recent headlines found for this symbol.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-card p-6 sm:p-8">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                  Why StockSense
                </p>

                <h3 className="mt-3 text-2xl font-semibold text-white">
                  Instant symbol search with smart autocomplete
                </h3>
              </div>

              <Activity className="h-6 w-6 text-sky-300" />
            </div>

            <div className="mt-6 grid gap-4">
              <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                <p className="text-sm text-slate-400">Debounced search</p>
                <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                  300ms input delay
                </p>
              </div>

              <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                <p className="text-sm text-slate-400">Keyboard support</p>
                <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                  Arrows + enter navigation
                </p>
              </div>

              <div className="min-w-0 overflow-hidden rounded-3xl border border-white/10 bg-slate-950/60 p-5">
                <p className="text-sm text-slate-400">Glassmorphic UI</p>
                <p className="mt-2 break-words text-base font-semibold leading-6 text-white sm:text-lg">
                  Responsive, premium styling
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card overflow-hidden rounded-[2rem] border border-white/10 bg-slate-950/80 p-6 sm:p-8">
            <div className="flex flex-col gap-4">
              <p className="text-sm uppercase tracking-[0.28em] text-slate-400">
                Getting started
              </p>

              <p className="text-lg leading-7 text-slate-300">
                Type “app” to see examples like AAPL – Apple Inc. then press
                enter or click the suggestion to load full ticker analysis.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                  <p className="text-sm text-slate-400">Example symbol</p>

                  <p className="mt-3 text-lg font-semibold text-white">
                    AAPL
                  </p>
                </div>

                <div className="rounded-3xl border border-white/10 bg-white/5 p-5">
                  <p className="text-sm text-slate-400">Quick tip</p>

                  <p className="mt-3 text-lg font-semibold text-white">
                    Use company names or tickers.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}