'use client';

import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { StockSearchPanel } from './StockSearchPanel';

const holdings = [
  {
    symbol: 'NVDA',
    name: 'NVIDIA Corporation',
    price: '$875.28',
    change: '+3.82%',
    positive: true,
    weight: '15.4%',
    marketValue: '$1,977,807.30',
  },
  {
    symbol: 'TSLA',
    name: 'Tesla Inc.',
    price: '$171.05',
    change: '-1.14%',
    positive: false,
    weight: '8.2%',
    marketValue: '$1,053,118.17',
  },
  {
    symbol: 'AMZN',
    name: 'Amazon.com Inc.',
    price: '$180.38',
    change: '+0.45%',
    positive: true,
    weight: '12.1%',
    marketValue: '$1,553,991.45',
  },
];

const riskBuckets = [
  { label: 'Tech growth', value: '42.5%', width: '42.5%' },
  { label: 'Energy', value: '18.2%', width: '18.2%' },
  { label: 'Cash / equivalents', value: '24.1%', width: '24.1%' },
];

const accountStats = [
  { label: 'Daily P&L', value: '+$301,522.18', tone: 'text-[#9bc53d]' },
  { label: 'Buying power', value: '$3,104,229.00', tone: 'text-[#ece8df]' },
  { label: 'Margin requirement', value: '12.5%', tone: 'text-[#ece8df]' },
  { label: 'Sharpe ratio', value: '2.84', tone: 'text-[#ece8df]' },
];

export function PortfolioTerminalScreen() {
  return (
    <div className="bg-[#0b0c0a] text-[#ece8df]">
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <section className="grid gap-8 border-b border-[#262a22] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="terminal-label">Portfolio</p>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e8b34b]">
                Sample account
              </span>
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f2eee3] sm:text-6xl">
              Research first.
              <span className="block text-[#777c6e]">Noise later.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a9a698]">
              Live company data sits at the top. The account below is sample
              data until brokerage and user accounts are connected.
            </p>
          </div>

          <div className="border-l border-[#262a22] pl-5 sm:pl-7">
            <p className="terminal-label">Net liquidation value</p>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-2">
              <p className="terminal-number text-4xl font-medium text-[#f2eee3] sm:text-5xl">
                $12,842,904.52
              </p>
              <span className="inline-flex items-center gap-1 font-mono text-sm text-[#9bc53d]">
                <ArrowUpRight className="h-4 w-4" />
                2.41%
              </span>
            </div>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5">
              {accountStats.map((stat) => (
                <div key={stat.label}>
                  <dt className="terminal-label">{stat.label}</dt>
                  <dd className={`terminal-number mt-1.5 text-sm ${stat.tone}`}>
                    {stat.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section className="border-b border-[#262a22] py-10">
          <StockSearchPanel />
        </section>

        <section className="grid border-b border-[#262a22] lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="py-10 lg:pr-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="terminal-label">Sample performance</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                  Portfolio vs S&amp;P 500
                </h2>
              </div>
              <div className="flex gap-5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#83887a]">
                <span className="flex items-center gap-2">
                  <span className="h-px w-5 bg-[#e8b34b]" /> Portfolio
                </span>
                <span className="flex items-center gap-2">
                  <span className="h-px w-5 bg-[#62675b]" /> S&amp;P 500
                </span>
              </div>
            </div>

            <svg
              className="mt-8 h-64 w-full"
              viewBox="0 0 1000 240"
              preserveAspectRatio="none"
              aria-label="Sample portfolio performance chart"
            >
              {[40, 90, 140, 190].map((y) => (
                <line key={y} x1="0" x2="1000" y1={y} y2={y} stroke="#20241d" strokeWidth="1" />
              ))}
              <path
                d="M0 190 L100 178 L200 198 L300 150 L400 160 L500 112 L600 124 L700 72 L800 84 L900 42 L1000 52"
                fill="none"
                stroke="#e8b34b"
                strokeWidth="2.5"
              />
              <path
                d="M0 202 L100 194 L200 198 L300 178 L400 184 L500 156 L600 162 L700 136 L800 142 L900 122 L1000 126"
                fill="none"
                stroke="#62675b"
                strokeDasharray="5 6"
                strokeWidth="1.5"
              />
            </svg>
            <div className="flex justify-between border-t border-[#20241d] pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
              <span>Jan</span>
              <span>Mar</span>
              <span>May</span>
              <span>Jul</span>
              <span>Sep</span>
              <span>Nov</span>
            </div>
          </div>

          <aside className="border-t border-[#262a22] py-10 lg:border-l lg:border-t-0 lg:pl-10">
            <p className="terminal-label">Sample risk exposure</p>
            <div className="mt-6 space-y-6">
              {riskBuckets.map((bucket) => (
                <div key={bucket.label}>
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="text-sm text-[#d8d2c4]">{bucket.label}</span>
                    <span className="terminal-number text-sm text-[#ece8df]">
                      {bucket.value}
                    </span>
                  </div>
                  <div className="mt-2 h-px bg-[#262a22]">
                    <div className="h-px bg-[#e8b34b]" style={{ width: bucket.width }} />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-8 border-l-2 border-[#e8b34b] pl-4 text-sm leading-6 text-[#a9a698]">
              Sample note: technology concentration is 42%. This is static
              demo analysis, not a recommendation.
            </p>
          </aside>
        </section>

        <section className="pt-10">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="terminal-label">Sample holdings</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                Positions
              </h2>
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
              Trading not connected
            </p>
          </div>

          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-y border-[#262a22] font-mono text-[10px] uppercase tracking-[0.16em] text-[#777c6e]">
                  <th className="py-3 pr-6 font-medium">Company</th>
                  <th className="px-6 py-3 font-medium">Price</th>
                  <th className="px-6 py-3 font-medium">Day</th>
                  <th className="px-6 py-3 font-medium">Weight</th>
                  <th className="py-3 pl-6 text-right font-medium">Market value</th>
                </tr>
              </thead>
              <tbody>
                {holdings.map((holding) => (
                  <tr key={holding.symbol} className="border-b border-[#1d201a] transition-colors hover:bg-[#10120e]">
                    <td className="py-5 pr-6">
                      <span className="font-mono text-sm font-semibold text-[#f2eee3]">
                        {holding.symbol}
                      </span>
                      <span className="ml-3 text-[#83887a]">{holding.name}</span>
                    </td>
                    <td className="terminal-number px-6 py-5 text-[#ece8df]">
                      {holding.price}
                    </td>
                    <td className={`px-6 py-5 font-mono ${holding.positive ? 'text-[#9bc53d]' : 'text-[#d97757]'}`}>
                      <span className="inline-flex items-center gap-1">
                        {holding.positive ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        )}
                        {holding.change}
                      </span>
                    </td>
                    <td className="terminal-number px-6 py-5 text-[#b8b3a6]">
                      {holding.weight}
                    </td>
                    <td className="terminal-number py-5 pl-6 text-right text-[#ece8df]">
                      {holding.marketValue}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
