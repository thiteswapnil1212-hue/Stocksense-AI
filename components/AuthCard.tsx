'use client';

import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { fetchAccountStatus } from '../lib/auth/client';

const MarketScene3D = dynamic(
  () => import('./MarketScene3D').then((module) => module.MarketScene3D),
  { ssr: false, loading: () => <div className="h-64 border border-[#17301f] bg-[#020805] sm:h-72" /> }
);

interface AuthCardProps {
  modeLabel: string;
  headline: string;
  headlineMuted: string;
  intro: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}

function accessFacts(configured: boolean) {
  return configured
    ? [
        { label: 'Authentication', value: 'Neon Auth' },
        { label: 'Session', value: 'Real account' },
        { label: 'Live data', value: 'Portfolio lookup' },
        { label: 'Account data', value: 'User-scoped' },
      ]
    : [
        { label: 'Credentials collected', value: 'None' },
        { label: 'Session created', value: 'None' },
        { label: 'Live data', value: 'Portfolio lookup' },
        { label: 'Trade Check', value: 'Local demo' },
      ];
}

export function AuthCard({
  modeLabel,
  headline,
  headlineMuted,
  intro,
  title,
  subtitle,
  children,
}: AuthCardProps) {
  const [configured, setConfigured] = useState(false);
  useEffect(() => {
    let cancelled = false;
    void fetchAccountStatus().then((status) => {
      if (!cancelled) setConfigured(status.configured);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="min-h-screen bg-[#041009] text-[#edf5e8]">
      <header className="border-b border-[#17301f] bg-[#041009]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-3" aria-label="StockSense home">
            <span className="flex h-7 w-7 items-center justify-center bg-[#1ad96b] font-mono text-[13px] font-bold text-[#03130a]">
              S
            </span>
            <span className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-[#f4fbf0]">
                StockSense
              </span>
              <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.22em] text-[#8aa391]">
                Market terminal
              </span>
            </span>
          </Link>
          <span className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8aa391] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1ad96b]" />
            {configured ? 'Account workspace' : 'Setup required'}
          </span>
        </div>
      </header>

      <div className="border-b border-[#0e2015] bg-[#07140b]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#718474] sm:px-6 sm:text-[10px] lg:px-10">
          <span>{configured ? 'Accounts connected' : 'Accounts setup required'}</span>
          <span className="text-right">
            Live search <span className="text-[#1ad96b]">Portfolio</span>
          </span>
        </div>
      </div>

      <main className="mx-auto grid max-w-[1440px] gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_460px] lg:items-center lg:px-10 lg:py-20">
        <section>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <p className="terminal-label">{modeLabel}</p>
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b]">
              {configured ? 'Account access' : 'Local demo available'}
            </span>
          </div>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">
            {headline}
            <span className="block text-[#718474]">{headlineMuted}</span>
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a8b8aa]">{intro}</p>

          <dl className="mt-10 grid max-w-2xl grid-cols-2 border-y border-[#17301f]">
            {accessFacts(configured).map((fact, index) => (
              <div
                key={fact.label}
                className={`py-5 pr-5 ${index % 2 === 1 ? 'border-l border-[#17301f] pl-5' : ''} ${
                  index > 1 ? 'border-t border-[#122619]' : ''
                }`}
              >
                <dt className="terminal-label">{fact.label}</dt>
                <dd className="mt-2 text-sm font-medium text-[#f4fbf0]">{fact.value}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 max-w-2xl">
            <MarketScene3D compact />
          </div>
        </section>

        <section className="border border-[#17301f] bg-[#07140b] p-6 sm:p-8">
          <p className="terminal-label text-[#1ad96b]">Access status</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#f4fbf0]">
            {title}
          </h2>
          <p className="mt-3 text-sm leading-6 text-[#a8b8aa]">{subtitle}</p>
          <div className="mt-7">{children}</div>
        </section>
      </main>
    </div>
  );
}
