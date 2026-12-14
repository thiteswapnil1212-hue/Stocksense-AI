'use client';

import Link from 'next/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';

const marketCards = [
  { label: 'NIFTY 50', value: '21,608.12', change: '+0.97%', spark: [20, 22, 19, 21, 24, 23, 25] },
  { label: 'S&P 500', value: '5,234.88', change: '+0.46%', spark: [22, 21, 24, 26, 27, 28, 29] },
  { label: 'NASDAQ', value: '16,112.74', change: '+1.12%', spark: [28, 27, 29, 30, 32, 33, 34] },
  { label: 'BTC', value: '68,190', change: '+2.84%', spark: [42, 41, 43, 45, 44, 47, 50] },
];

const panelMetrics = [
  { label: 'Sample stance', value: 'Strong buy' },
  { label: 'Illustrative confidence', value: '92%' },
  { label: 'Risk', value: 'Moderate' },
  { label: 'Sentiment', value: 'Bullish' },
];

const positions = [
  { symbol: 'AAPL', signal: 'Buy', confidence: '95%', status: 'Active' },
  { symbol: 'NVDA', signal: 'Buy', confidence: '91%', status: 'Active' },
  { symbol: 'TSLA', signal: 'Hold', confidence: '76%', status: 'Monitoring' },
  { symbol: 'RELIANCE', signal: 'Buy', confidence: '88%', status: 'Active' },
];

const allocation = [
  { label: 'Equities', value: '64%', width: '64%' },
  { label: 'Crypto', value: '18%', width: '18%' },
  { label: 'Cash', value: '18%', width: '18%' },
];

function Sparkline({ values }: { values: number[] }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 92 - ((value - min) / (max - min || 1)) * 84;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="h-10 w-full overflow-visible"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke="#e8b34b"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function TradingChart() {
  return (
    <svg
      viewBox="0 0 1000 320"
      preserveAspectRatio="none"
      className="h-72 w-full"
      aria-label="Sample intraday market trend chart"
    >
      {[48, 112, 176, 240, 304].map((y) => (
        <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#20241d" strokeWidth="1" />
      ))}
      {[125, 250, 375, 500, 625, 750, 875].map((x) => (
        <line key={x} x1={x} x2={x} y1="0" y2="320" stroke="#171a15" strokeWidth="1" />
      ))}
      <path
        d="M0 238 C110 206 175 176 255 190 C335 204 380 132 470 148 C560 164 620 116 720 102 C820 88 910 72 1000 62 L1000 320 L0 320 Z"
        fill="#e8b34b"
        opacity="0.07"
      />
      <path
        d="M0 238 C110 206 175 176 255 190 C335 204 380 132 470 148 C560 164 620 116 720 102 C820 88 910 72 1000 62"
        fill="none"
        stroke="#e8b34b"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      <path
        d="M0 258 C130 244 230 230 340 218 C470 204 570 188 700 172 C820 158 920 148 1000 140"
        fill="none"
        stroke="#62675b"
        strokeDasharray="5 7"
        strokeWidth="1.5"
      />
      <circle cx="470" cy="148" r="4" fill="#0b0c0a" stroke="#e8b34b" strokeWidth="2" />
      <circle cx="1000" cy="62" r="4" fill="#e8b34b" />
    </svg>
  );
}

export function DashboardPreview() {
  return (
    <div className="bg-[#0b0c0a] text-[#ece8df]">
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <section className="grid gap-8 border-b border-[#262a22] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="terminal-label">Dashboard</p>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e8b34b]">
                Sample market overview
              </span>
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f2eee3] sm:text-6xl">
              The market,
              <span className="block text-[#777c6e]">stripped down.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a9a698]">
              This overview is a static sample. For live company price,
              valuation, range and headlines, use the lookup in Portfolio.
            </p>
            <Link
              href="/portfolio"
              className="mt-6 inline-flex items-center gap-2 border border-[#343a2e] px-4 py-2.5 text-sm font-medium text-[#f2eee3] transition-colors hover:border-[#e8b34b] hover:text-[#e8b34b]"
            >
              Open live company lookup
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="border-l border-[#262a22] pl-5 sm:pl-7">
            <p className="terminal-label">Sample account value</p>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <p className="terminal-number text-4xl font-medium text-[#f2eee3] sm:text-5xl">
                $1,486,200
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-sm text-[#9bc53d]">
                <ArrowUpRight className="h-4 w-4" />
                2.6%
              </span>
            </div>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5">
              <div>
                <dt className="terminal-label">Daily P/L</dt>
                <dd className="terminal-number mt-1.5 text-sm text-[#9bc53d]">+$16,400</dd>
              </div>
              <div>
                <dt className="terminal-label">Exposure</dt>
                <dd className="terminal-number mt-1.5 text-sm text-[#ece8df]">64% equities</dd>
              </div>
              <div>
                <dt className="terminal-label">Data source</dt>
                <dd className="mt-1.5 text-sm text-[#ece8df]">Static sample</dd>
              </div>
              <div>
                <dt className="terminal-label">Live route</dt>
                <dd className="mt-1.5 text-sm text-[#e8b34b]">Portfolio lookup</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="border-b border-[#262a22] py-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="terminal-label">Sample index tape</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                Markets at a glance
              </h2>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
              Not a live feed
            </p>
          </div>

          <div className="mt-7 grid border border-[#262a22] sm:grid-cols-2 xl:grid-cols-4">
            {marketCards.map((market, index) => (
              <article
                key={market.label}
                className={`min-w-0 bg-[#0e100d] p-5 ${
                  index > 0 ? 'border-t border-[#262a22] sm:border-t-0' : ''
                } ${index % 2 === 1 ? 'sm:border-l sm:border-[#262a22]' : ''} ${
                  index > 1 ? 'sm:border-t sm:border-[#262a22] xl:border-t-0' : ''
                } ${index > 0 ? 'xl:border-l xl:border-[#262a22]' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="terminal-label">{market.label}</p>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#62675b]">
                    Sample
                  </span>
                </div>
                <p className="terminal-number mt-5 whitespace-nowrap text-3xl font-medium text-[#f2eee3]">
                  {market.value}
                </p>
                <p className="mt-2 inline-flex items-center gap-1 font-mono text-sm text-[#9bc53d]">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  {market.change}
                </p>
                <div className="mt-5 border-t border-[#20241d] pt-3">
                  <Sparkline values={market.spark} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="grid border-b border-[#262a22] lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="py-10 lg:pr-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="terminal-label">Sample intraday trend</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                  Illustrative flow
                </h2>
              </div>
              <div className="flex gap-5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#83887a]">
                <span className="flex items-center gap-2">
                  <span className="h-px w-5 bg-[#e8b34b]" /> Sample index
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-px w-5 bg-[#62675b]" /> Baseline
                </span>
              </div>
            </div>
            <div className="mt-8 border border-[#262a22] bg-[#0e100d] px-4 py-5 sm:px-6">
              <TradingChart />
              <div className="flex justify-between border-t border-[#20241d] pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                <span>09:15</span>
                <span>11:00</span>
                <span>13:00</span>
                <span>15:30</span>
              </div>
            </div>
          </div>

          <aside className="border-t border-[#262a22] py-10 lg:border-l lg:border-t-0 lg:pl-10">
            <p className="terminal-label">Sample analysis</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
              Signal snapshot
            </h2>
            <dl className="mt-7 divide-y divide-[#20241d] border-y border-[#262a22]">
              {panelMetrics.map((metric) => (
                <div key={metric.label} className="flex items-baseline justify-between gap-5 py-4">
                  <dt className="text-sm text-[#83887a]">{metric.label}</dt>
                  <dd className="terminal-number text-right text-lg text-[#f2eee3]">
                    {metric.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-7 border-l-2 border-[#e8b34b] pl-4 text-sm leading-6 text-[#a9a698]">
              Static demo analysis only. No live model, order flow or
              personalised recommendation is connected.
            </p>
          </aside>
        </section>

        <section className="grid gap-10 pt-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="terminal-label">Sample recent analysis</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                  Signals and confidence
                </h2>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                Illustrative only
              </p>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-y border-[#262a22] font-mono text-[10px] uppercase tracking-[0.16em] text-[#777c6e]">
                    <th className="py-3 pr-6 font-medium">Symbol</th>
                    <th className="px-6 py-3 font-medium">Signal</th>
                    <th className="px-6 py-3 font-medium">Confidence</th>
                    <th className="py-3 pl-6 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {positions.map((position) => (
                    <tr
                      key={position.symbol}
                      className="border-b border-[#1d201a] transition-colors hover:bg-[#10120e]"
                    >
                      <td className="py-5 pr-6 font-mono font-semibold text-[#f2eee3]">
                        {position.symbol}
                      </td>
                      <td className="px-6 py-5 text-[#d8d2c4]">{position.signal}</td>
                      <td className="terminal-number px-6 py-5 text-[#b8b3a6]">
                        {position.confidence}
                      </td>
                      <td className="py-5 pl-6 text-right font-mono text-[#e8b34b]">
                        {position.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="border-t border-[#262a22] pt-10 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="terminal-label">Sample allocation</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
              Exposure
            </h2>
            <div className="mt-7 space-y-6">
              {allocation.map((item) => (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-[#d8d2c4]">{item.label}</span>
                    <span className="terminal-number text-sm text-[#ece8df]">{item.value}</span>
                  </div>
                  <div className="mt-2 h-px bg-[#262a22]">
                    <div className="h-px bg-[#e8b34b]" style={{ width: item.width }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm leading-6 text-[#83887a]">
              Allocation is sample account data for product demonstration,
              not a brokerage balance.
            </p>
          </aside>
        </section>
      </main>
    </div>
  );
}
