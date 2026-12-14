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
import { Search, ExternalLink } from 'lucide-react';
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
  if (value == null) return 'text-[#b8b3a6]';
  return value >= 0 ? 'text-[#9bc53d]' : 'text-[#d97757]';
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
      <div className="grid min-w-0 gap-8">
        <div className="min-w-0 space-y-6">
          <div className="terminal-panel relative z-30 p-5 sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="terminal-label">
                  Live research
                </p>

                <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#f2eee3] sm:text-4xl">
                  Company lookup
                </h2>

                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#a9a698]">
                  Price, valuation, range and headlines for one company at a time.
                </p>
              </div>
            </div>

            <div className="relative mt-8">
              <div className="flex items-center gap-3 border border-[#343a2e] bg-[#080907] px-4 py-4 focus-within:border-[#e8b34b]">
                <Search className="h-5 w-5 shrink-0 text-[#e8b34b]" />

                <input
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setSelectedSymbol(null);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder="Ticker or company — AAPL, Reliance, NVDA"
                  className="min-w-0 flex-1 bg-transparent font-mono text-[15px] text-[#f2eee3] outline-none placeholder:text-[#62675b]"
                  aria-label="Stock search"
                />
              </div>

              {suggestions.length > 0 && (
                <div
                  className="absolute left-0 right-0 z-[100] mt-2 max-h-80 overflow-y-auto border border-[#343a2e] bg-[#0e100d] shadow-2xl shadow-black/60"
                >
                  {suggestions.map((item, index) => (
                    <button
                      key={`${item.symbol}-${index}`}
                      type="button"
                      onClick={() => handleSelect(item)}
                      className={`flex w-full items-center justify-between gap-3 border-b border-[#1d201a] px-4 py-4 text-left transition hover:bg-[#151812] ${
                        index === selectedIndex ? 'bg-[#1a1e16]' : ''
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-[#f2eee3]">
                          {item.symbol}
                        </p>

                        <p className="mt-1 text-sm text-[#83887a]">
                          {item.name}
                        </p>
                      </div>

                      <p className="text-xs uppercase tracking-[0.24em] text-[#62675b]">
                        {item.exchange ?? 'N/A'}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="terminal-label mr-1">Quick lookup</span>
                {['AAPL', 'RELIANCE.NS', 'NVDA', 'MSFT'].map((symbol) => (
                  <button
                    key={symbol}
                    type="button"
                    onClick={() => {
                      setSelectedSymbol(symbol);
                      setQuery(`${symbol} - Quick lookup`);
                      setSuggestions([]);
                      setSelectedIndex(-1);
                    }}
                    className="border border-[#343a2e] px-3 py-1.5 font-mono text-[11px] text-[#b8b3a6] transition-colors hover:border-[#e8b34b] hover:text-[#f2eee3]"
                  >
                    {symbol}
                  </button>
                ))}
              </div>

              {searching && !suggestions.length && (
                <div className="mt-3 flex items-center gap-3 px-1">
                  <Loader size="sm" />

                  <span className="shrink-0 text-right text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                    Searching symbols
                  </span>
                </div>
              )}
            </div>
          </div>

          {error ? (
            <div className="border border-[#5a3428] bg-[#1c120e] p-5 text-[#e8b4a0]">
              <p className="text-sm font-semibold">{error}</p>

              <p className="mt-2 text-sm text-[#b8b3a6]">
                Try a different ticker or refresh the page.
              </p>
            </div>
          ) : null}

          <div className="relative z-0 grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="terminal-panel min-w-0 p-5 sm:p-7">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div>
                  <p className="terminal-label">
                    Company
                  </p>

                  <h3 className="mt-3 break-words text-3xl font-semibold tracking-[-0.035em] text-[#f2eee3]">
                    {quote?.longName ||
                      quote?.shortName ||
                      'No company selected'}
                  </h3>

                  <p className="mt-1 text-sm text-[#83887a]">
                    {quote?.symbol ?? ''}
                  </p>
                </div>

                <div className="inline-flex max-w-full items-center gap-2 self-start border border-[#343a2e] bg-[#0e100d] px-3 py-2 text-[11px] uppercase leading-5 tracking-[0.12em] text-[#b8b3a6]">
                  Live market data
                </div>
              </div>

              <div className="mt-8 min-h-[240px]">
                {loading ? (
                  <StockDataSkeleton />
                ) : quote ? (
                  <div className="space-y-8">
                    <div className="grid min-w-0 gap-4 md:grid-cols-3">
                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          Price
                        </p>

                        <p className="terminal-number mt-3 whitespace-nowrap text-3xl font-medium text-[#f2eee3]">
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

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          Market cap
                        </p>

                        <p className="terminal-number mt-3 break-words text-xl font-medium text-[#f2eee3]">
                          {formatMarketCap(quote.marketCap)}
                        </p>

                        <p className="mt-2 text-sm text-[#83887a]">
                          {quote.exchangeName ?? 'Exchange'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          Valuation
                        </p>

                        <p className="terminal-number mt-3 break-words text-xl font-medium text-[#f2eee3]">
                          {quote.trailingPE?.toFixed(2) ?? 'N/A'}
                        </p>

                        <p className="mt-2 text-sm text-[#83887a]">
                          P/E ratio
                        </p>
                      </div>
                    </div>

                    <div className="grid min-w-0 gap-4 md:grid-cols-3">
                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          Day range
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-[#f2eee3]">
                          {quote.dayLow ?? 'N/A'} - {quote.dayHigh ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          52w range
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-[#f2eee3]">
                          {quote.fiftyTwoWeekLow ?? 'N/A'} -{' '}
                          {quote.fiftyTwoWeekHigh ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="whitespace-nowrap text-xs uppercase tracking-[0.16em] text-[#83887a] sm:text-sm">
                          Volume
                        </p>

                        <p className="mt-3 break-words text-sm leading-6 text-[#f2eee3]">
                          {quote.regularMarketVolume?.toLocaleString() ?? 'N/A'}
                        </p>
                      </div>
                    </div>

                    <div className="h-[360px] border border-[#262a22] bg-[#0e100d] p-4 sm:p-5">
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
                                  stopColor="#e8b34b"
                                  stopOpacity={0.8}
                                />

                                <stop
                                  offset="95%"
                                  stopColor="#e8b34b"
                                  stopOpacity={0.08}
                                />
                              </linearGradient>
                            </defs>

                            <CartesianGrid
                              stroke="rgba(236,232,223,0.08)"
                              vertical={false}
                            />

                            <XAxis
                              dataKey="date"
                              tick={{
                                fill: '#83887a',
                                fontSize: 12,
                              }}
                              axisLine={false}
                              tickLine={false}
                            />

                            <YAxis
                              tick={{
                                fill: '#83887a',
                                fontSize: 12,
                              }}
                              axisLine={false}
                              tickLine={false}
                              width={56}
                            />

                            <Tooltip
                              contentStyle={{
                                backgroundColor: '#11130f',
                                borderColor:
                                  '#343a2e',
                              }}
                              labelStyle={{ color: '#f2eee3' }}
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
                              stroke="#e8b34b"
                              fillOpacity={1}
                              fill="url(#priceGradient)"
                              strokeWidth={3}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      ) : (
                        <div className="flex h-full items-center justify-center text-[#62675b]">
                          Price history not available.
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="flex h-full min-h-[240px] items-center justify-center text-[#83887a]">
                    Select a company to load live data.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-6">
              <div className="terminal-panel min-w-0 p-5 sm:p-7">
                <div className="flex items-center gap-3 text-[#b8b3a6]">

                  <p className="text-sm uppercase tracking-[0.28em]">
                    Snapshot
                  </p>
                </div>

                <div className="mt-6 grid min-w-0 gap-4 min-[460px]:grid-cols-2">
                  {loading ? (
                    <div className="min-[460px]:col-span-2">
                      <SnapshotSkeleton />
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="text-sm text-[#83887a]">
                          Previous close
                        </p>

                        <p className="mt-2 break-words text-base font-medium leading-6 text-[#f2eee3]">
                          {quote?.previousClose?.toLocaleString('en-US', {
                            style: 'currency',
                            currency: quote?.currency ?? 'USD',
                          }) ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="text-sm text-[#83887a]">
                          Dividend yield
                        </p>

                        <p className="mt-2 break-words text-base font-medium leading-6 text-[#f2eee3]">
                          {formatDividendYield(quote?.dividendYield)}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="text-sm text-[#83887a]">Sector</p>

                        <p className="mt-2 break-words text-base font-medium leading-6 text-[#f2eee3]">
                          {quote?.sector ?? 'N/A'}
                        </p>
                      </div>

                      <div className="min-w-0 overflow-hidden border border-[#262a22] bg-[#0e100d] p-5">
                        <p className="text-sm text-[#83887a]">Industry</p>

                        <p className="mt-2 break-words text-base font-medium leading-6 text-[#f2eee3]">
                          {quote?.industry ?? 'N/A'}
                        </p>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="terminal-panel min-w-0 p-5 sm:p-7">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="terminal-label">
                      Headlines
                    </p>

                    <h3 className="mt-3 text-xl font-semibold text-[#f2eee3]">
                      News for {quote?.symbol ?? 'your stock'}
                    </h3>
                  </div>

                  <ExternalLink className="h-5 w-5 text-[#b8b3a6]" />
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
                        className="block border border-[#262a22] bg-[#0e100d] p-4 transition-colors hover:border-[#e8b34b]/50 hover:bg-[#12150f]"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <p className="min-w-0 break-words font-semibold text-[#f2eee3]">
                            {item.title}
                          </p>

                          <span className="shrink-0 text-right text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                            {item.publisher ?? item.provider ?? 'News'}
                          </span>
                        </div>

                        <p className="mt-2 text-sm leading-6 text-[#a9a698]">
                          {item.summary ??
                            'Read the latest market commentary and updates.'}
                        </p>
                      </a>
                    ))
                  ) : (
                    <div className="text-[#62675b]">
                      {newsError ??
                        'No recent headlines found for this symbol.'}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}