'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowRight, ArrowUpRight } from 'lucide-react';
import dynamic from 'next/dynamic';

const MarketScene3D = dynamic(
  () => import('./MarketScene3D').then((module) => module.MarketScene3D),
  { ssr: false, loading: () => <div className="h-80 border border-[#17301f] bg-[#020805] sm:h-96" /> }
);

const marketCards = [
  { label: 'NIFTY 50', value: '21,608.12', change: '+0.97%', positive: true, spark: [20, 22, 19, 21, 24, 23, 25], series: [42, 45, 43, 48, 52, 50, 56, 61, 59, 66, 70, 74] },
  { label: 'S&P 500', value: '5,234.88', change: '+0.46%', positive: true, spark: [22, 21, 24, 26, 27, 28, 29], series: [48, 47, 50, 53, 52, 56, 58, 57, 61, 64, 63, 67] },
  { label: 'NASDAQ', value: '16,112.74', change: '+1.12%', positive: true, spark: [28, 27, 29, 30, 32, 33, 34], series: [38, 42, 40, 47, 52, 50, 58, 63, 61, 70, 76, 82] },
  { label: 'BTC', value: '68,190', change: '-1.24%', positive: false, spark: [50, 47, 48, 44, 45, 42, 40], series: [78, 74, 76, 70, 72, 66, 68, 62, 64, 58, 56, 52] },
];

const ranges = ['1D', '1W', '1M', '1Y'] as const;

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

function Sparkline({ values, positive }: { values: number[]; positive: boolean }) {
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
        stroke={positive ? '#1ad96b' : '#ff4d47'}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
}

function TradingChart({ values, positive }: { values: number[]; positive: boolean }) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const points = values.map((value, index) => {
    const x = (index / (values.length - 1)) * 1000;
    const y = 282 - ((value - min) / (max - min || 1)) * 224;
    return [x, y] as const;
  });
  const line = points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const color = positive ? '#1ad96b' : '#ff4d47';
  return (
    <svg viewBox="0 0 1000 320" preserveAspectRatio="none" className="h-72 w-full" aria-label="Sample market trend chart">
      {[48, 112, 176, 240, 304].map((y) => (
        <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#122619" strokeWidth="1" />
      ))}
      {[125, 250, 375, 500, 625, 750, 875].map((x) => (
        <line key={x} x1={x} x2={x} y1="0" y2="320" stroke="#0e2015" strokeWidth="1" />
      ))}
      <path d={`${line} L1000 320 L0 320 Z`} fill={color} opacity="0.08" />
      <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {points.map(([x, y], index) => (
        <circle key={index} cx={x} cy={y} r={index === points.length - 1 ? 5 : 3} fill="#041009" stroke={color} strokeWidth="2" />
      ))}
    </svg>
  );
}

export function DashboardPreview() {
  const [selectedLabel, setSelectedLabel] = useState('NIFTY 50');
  const [range, setRange] = useState<(typeof ranges)[number]>('1D');
  const selectedMarket = marketCards.find((market) => market.label === selectedLabel) ?? marketCards[0];
  const chartValues = useMemo(() => {
    const count = range === '1D' ? 6 : range === '1W' ? 8 : range === '1M' ? 10 : 12;
    return selectedMarket.series.slice(-count);
  }, [range, selectedMarket]);

  return (
    <div className="bg-[#041009] text-[#edf5e8]">
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <section className="grid gap-8 border-b border-[#17301f] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="terminal-label">Dashboard</p>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b]">
                Sample market overview
              </span>
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">
              The market,
              <span className="block text-[#718474]">stripped down.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a8b8aa]">
              This overview is a static sample. For live company price,
              valuation, range and headlines, use the lookup in Portfolio.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/trade-check"
                className="inline-flex items-center gap-2 bg-[#1ad96b] px-4 py-2.5 text-sm font-semibold text-[#03130a] transition-colors hover:bg-[#4be584]"
              >
                Open today&apos;s Risk Desk
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/portfolio"
                className="inline-flex items-center gap-2 border border-[#245233] px-4 py-2.5 text-sm font-medium text-[#f4fbf0] transition-colors hover:border-[#1ad96b] hover:text-[#1ad96b]"
              >
                Open live company lookup
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="border-l border-[#17301f] pl-5 sm:pl-7">
            <p className="terminal-label">Sample account value</p>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <p className="terminal-number text-4xl font-medium text-[#f4fbf0] sm:text-5xl">
                $1,486,200
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-sm text-[#1ad96b]">
                <ArrowUpRight className="h-4 w-4" />
                2.6%
              </span>
            </div>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5">
              <div>
                <dt className="terminal-label">Daily P/L</dt>
                <dd className="terminal-number mt-1.5 text-sm text-[#1ad96b]">+$16,400</dd>
              </div>
              <div>
                <dt className="terminal-label">Exposure</dt>
                <dd className="terminal-number mt-1.5 text-sm text-[#edf5e8]">64% equities</dd>
              </div>
              <div>
                <dt className="terminal-label">Data source</dt>
                <dd className="mt-1.5 text-sm text-[#edf5e8]">Static sample</dd>
              </div>
              <div>
                <dt className="terminal-label">Live route</dt>
                <dd className="mt-1.5 text-sm text-[#1ad96b]">Portfolio lookup</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="border-b border-[#17301f] py-10">
          <div className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)] lg:items-center">
            <div>
              <p className="terminal-label text-[#1ad96b]">Advanced visual system</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#f4fbf0]">Green tape. Red risk. Real depth.</h2>
              <p className="mt-4 text-sm leading-6 text-[#a8b8aa]">A real-time 3D candlestick sculpture reacts to your pointer. It is the visual signature, not a data claim.</p>
              <div className="mt-5 flex gap-5 font-mono text-[10px] uppercase tracking-[0.16em]">
                <span className="text-[#1ad96b]">● Opportunity</span>
                <span className="text-[#ff4d47]">● Risk</span>
              </div>
            </div>
            <MarketScene3D />
          </div>
        </section>

        <section className="border-b border-[#17301f] py-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="terminal-label">Sample index tape · select one</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
                Markets at a glance
              </h2>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
              Not a live feed
            </p>
          </div>

          <div className="mt-7 grid border border-[#17301f] sm:grid-cols-2 xl:grid-cols-4">
            {marketCards.map((market, index) => (
              <button
                type="button"
                onClick={() => setSelectedLabel(market.label)}
                aria-pressed={selectedLabel === market.label}
                key={market.label}
                className={`min-w-0 p-5 text-left transition-colors hover:bg-[#0a1f11] ${selectedLabel === market.label ? 'bg-[#0a1f11] shadow-[inset_0_2px_0_#1ad96b]' : 'bg-[#07140b]'} ${
                  index > 0 ? 'border-t border-[#17301f] sm:border-t-0' : ''
                } ${index % 2 === 1 ? 'sm:border-l sm:border-[#17301f]' : ''} ${
                  index > 1 ? 'sm:border-t sm:border-[#17301f] xl:border-t-0' : ''
                } ${index > 0 ? 'xl:border-l xl:border-[#17301f]' : ''}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="terminal-label">{market.label}</p>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#5d6f61]">
                    Sample
                  </span>
                </div>
                <p className="terminal-number mt-5 whitespace-nowrap text-3xl font-medium text-[#f4fbf0]">
                  {market.value}
                </p>
                <p className={`mt-2 inline-flex items-center gap-1 font-mono text-sm ${market.positive ? 'text-[#1ad96b]' : 'text-[#ff4d47]'}`}>
                  {market.positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                  {market.change}
                </p>
                <div className="mt-5 border-t border-[#122619] pt-3">
                  <Sparkline values={market.spark} positive={market.positive} />
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="grid border-b border-[#17301f] lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="py-10 lg:pr-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="terminal-label">Sample trend · {selectedMarket.label} · {range}</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
                  {selectedMarket.label} flow
                </h2>
              </div>
              <div className="flex border border-[#17301f]" role="group" aria-label="Sample chart range">
                {ranges.map((item) => (
                  <button key={item} type="button" onClick={() => setRange(item)} aria-pressed={range === item} className={`px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] transition-colors ${range === item ? 'bg-[#1ad96b] text-[#03130a]' : 'text-[#8aa391] hover:text-[#f4fbf0]'}`}>{item}</button>
                ))}
              </div>
            </div>
            <div className="mt-8 border border-[#17301f] bg-[#07140b] px-4 py-5 sm:px-6">
              <TradingChart values={chartValues} positive={selectedMarket.positive} />
              <div className="flex justify-between border-t border-[#122619] pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
                <span>09:15</span>
                <span>11:00</span>
                <span>13:00</span>
                <span>15:30</span>
              </div>
            </div>
          </div>

          <aside className="border-t border-[#17301f] py-10 lg:border-l lg:border-t-0 lg:pl-10">
            <p className="terminal-label">Sample analysis</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
              Signal snapshot
            </h2>
            <dl className="mt-7 divide-y divide-[#122619] border-y border-[#17301f]">
              {panelMetrics.map((metric) => (
                <div key={metric.label} className="flex items-baseline justify-between gap-5 py-4">
                  <dt className="text-sm text-[#8aa391]">{metric.label}</dt>
                  <dd className="terminal-number text-right text-lg text-[#f4fbf0]">
                    {metric.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-7 border-l-2 border-[#1ad96b] pl-4 text-sm leading-6 text-[#a8b8aa]">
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
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
                  Signals and confidence
                </h2>
              </div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
                Illustrative only
              </p>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                  <tr className="border-y border-[#17301f] font-mono text-[10px] uppercase tracking-[0.16em] text-[#718474]">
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
                      className="border-b border-[#0e2015] transition-colors hover:bg-[#07140b]"
                    >
                      <td className="py-5 pr-6 font-mono font-semibold text-[#f4fbf0]">
                        {position.symbol}
                      </td>
                      <td className="px-6 py-5 text-[#dce8dc]">{position.signal}</td>
                      <td className="terminal-number px-6 py-5 text-[#b7c6b8]">
                        {position.confidence}
                      </td>
                      <td className="py-5 pl-6 text-right font-mono text-[#1ad96b]">
                        {position.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <aside className="border-t border-[#17301f] pt-10 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <p className="terminal-label">Sample allocation</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
              Exposure
            </h2>
            <div className="mt-7 space-y-6">
              {allocation.map((item) => (
                <div key={item.label}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-[#dce8dc]">{item.label}</span>
                    <span className="terminal-number text-sm text-[#edf5e8]">{item.value}</span>
                  </div>
                  <div className="mt-2 h-px bg-[#17301f]">
                    <div className="h-px bg-[#1ad96b]" style={{ width: item.width }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-8 text-sm leading-6 text-[#8aa391]">
              Allocation is sample account data for product demonstration,
              not a brokerage balance.
            </p>
          </aside>
        </section>

        <section className="border-t border-[#17301f] py-10">
          <p className="terminal-label">Decision system · Phases 1–6</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">Plan. Check. Review. Prove.</h2>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[
              ['Trade Check', 'PASS / RESIZE / STOP before execution', '/trade-check'],
              ['Journal', 'Behaviour memory and Weekly Mirror', '/journal'],
              ['Autopsy', 'True-P&L, tax buckets, expiry guardrail', '/autopsy'],
              ['Research', 'Cited filing search and Portfolio X-Ray', '/research'],
              ['Capture', 'Screenshot, voice, Hinglish — confirm first', '/capture'],
              ['Lab', 'Honest backtest ledger, scenarios, alerts', '/lab'],
            ].map(([label, detail, href]) => (
              <a key={href} href={href} className="terminal-panel block p-5">
                <span className="text-base font-semibold text-[#f4fbf0]">{label}</span>
                <span className="mt-1 block text-sm leading-6 text-[#8aa391]">{detail}</span>
                <span className="mt-3 block font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b]">Open →</span>
              </a>
            ))}
          </div>
          <p className="mt-4 text-xs leading-5 text-[#718474]">Demo/sample data is labelled inside each module. No tips, targets, predictions or order placement.</p>
        </section>
      </main>
    </div>
  );
}
