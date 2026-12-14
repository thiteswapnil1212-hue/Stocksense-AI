'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BarChart3, LayoutGrid, TerminalSquare } from 'lucide-react';
import type { ReactNode } from 'react';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutGrid },
  { label: 'Portfolio', href: '/portfolio', icon: BarChart3 },
  { label: 'Workspace', href: '/workspace', icon: TerminalSquare },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-[#0b0c0a] text-[#ece8df]">
      <header className="sticky top-0 z-50 border-b border-[#262a22] bg-[#0b0c0a]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-stretch justify-between px-4 sm:px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-3 pr-6" aria-label="StockSense home">
            <span className="flex h-7 w-7 items-center justify-center bg-[#e8b34b] font-mono text-[13px] font-bold text-[#17130a]">
              S
            </span>
            <span className="leading-none">
              <span className="block text-[15px] font-semibold tracking-[-0.02em] text-[#f2eee3]">
                StockSense
              </span>
              <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.22em] text-[#8b8f83]">
                Market terminal
              </span>
            </span>
          </Link>

          <nav className="hidden items-stretch md:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center px-5 text-[13px] font-medium transition-colors ${
                    active ? 'text-[#f2eee3]' : 'text-[#8b8f83] hover:text-[#d8d2c4]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-5 bottom-0 h-px ${
                      active ? 'bg-[#e8b34b]' : 'bg-transparent'
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-2 pl-6 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8b8f83] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#e8b34b]" />
            Demo workspace
          </div>
        </div>
      </header>

      <div className="border-b border-[#1d201a] bg-[#0e100d]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#777c6e] sm:px-6 sm:text-[10px] lg:px-10">
          <span>Sample account data</span>
          <span className="text-right">
            Live search <span className="text-[#e8b34b]">Portfolio</span>
          </span>
        </div>
      </div>

      <main className="pb-24 md:pb-0">{children}</main>

      <nav className="fixed bottom-0 left-0 z-40 grid w-full grid-cols-3 border-t border-[#262a22] bg-[#0b0c0a]/95 backdrop-blur-md md:hidden">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-1 px-3 py-3 text-[11px] font-medium ${
                active ? 'text-[#f2eee3]' : 'text-[#777c6e]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              <span
                className={`absolute inset-x-8 top-0 h-px ${
                  active ? 'bg-[#e8b34b]' : 'bg-transparent'
                }`}
              />
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
