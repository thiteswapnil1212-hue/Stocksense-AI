'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Command,
  LayoutGrid,
  Search,
  ShieldCheck,
  TerminalSquare,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { fetchAccountStatus, signOut } from '../lib/auth/client';

const navItems = [
  { label: 'Dashboard', href: '/', icon: LayoutGrid },
  { label: 'Trade Check', href: '/trade-check', icon: ShieldCheck },
  { label: 'Journal', href: '/journal', icon: BookOpenCheck },
  { label: 'Research', href: '/research', icon: BookOpenCheck },
  { label: 'Lab', href: '/lab', icon: TerminalSquare },
  { label: 'Portfolio', href: '/portfolio', icon: BarChart3 },
  { label: 'Workspace', href: '/workspace', icon: TerminalSquare },
];

const commandActions = [
  { label: 'Dashboard', detail: 'Sample market overview', href: '/', kind: 'Page' },
  { label: 'Trade Check', detail: 'Pre-trade guardrail and Risk Desk', href: '/trade-check', kind: 'Guardrail' },
  { label: 'Journal', detail: 'Behaviour journal, Weekly Mirror and memory', href: '/journal', kind: 'Journal' },
  { label: 'Autopsy', detail: 'True-P&L, tax buckets and expiry guardrail', href: '/autopsy', kind: 'Phase 3' },
  { label: 'Research', detail: 'Cited filing search and Portfolio X-Ray', href: '/research', kind: 'Phase 4' },
  { label: 'Capture', detail: 'Screenshot, voice and Hinglish input with confirm', href: '/capture', kind: 'Phase 5' },
  { label: 'Lab', detail: 'Honest backtest ledger, scenarios and alerts', href: '/lab', kind: 'Phase 6' },
  { label: 'Portfolio', detail: 'Live company lookup', href: '/portfolio', kind: 'Page' },
  { label: 'Workspace', detail: 'Sample research session', href: '/workspace', kind: 'Page' },
  { label: 'AAPL', detail: 'Apple Inc. · live lookup', href: '/portfolio?symbol=AAPL', kind: 'Symbol' },
  { label: 'NVDA', detail: 'NVIDIA Corporation · live lookup', href: '/portfolio?symbol=NVDA', kind: 'Symbol' },
  { label: 'MSFT', detail: 'Microsoft Corporation · live lookup', href: '/portfolio?symbol=MSFT', kind: 'Symbol' },
  { label: 'RELIANCE.NS', detail: 'Reliance Industries · live lookup', href: '/portfolio?symbol=RELIANCE.NS', kind: 'Symbol' },
  { label: 'TSLA', detail: 'Tesla Inc. · live lookup', href: '/portfolio?symbol=TSLA', kind: 'Symbol' },
  { label: 'Sign in', detail: 'Account access', href: '/signin', kind: 'Access' },
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [activeCommand, setActiveCommand] = useState(0);
  const commandInputRef = useRef<HTMLInputElement>(null);
  const [accountEmail, setAccountEmail] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAccountStatus().then((status) => {
      if (!cancelled) setAccountEmail(status.user?.email ?? null);
    });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const filteredActions = useMemo(() => {
    const query = commandQuery.trim().toLowerCase();
    if (!query) return commandActions;
    return commandActions.filter((action) =>
      `${action.label} ${action.detail} ${action.kind}`.toLowerCase().includes(query)
    );
  }, [commandQuery]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === 'Escape') setPaletteOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!paletteOpen) return;
    setCommandQuery('');
    setActiveCommand(0);
    const timeout = window.setTimeout(() => commandInputRef.current?.focus(), 30);
    return () => window.clearTimeout(timeout);
  }, [paletteOpen]);

  const runCommand = (href: string) => {
    setPaletteOpen(false);
    router.push(href);
  };

  return (
    <div className="min-h-screen bg-[#041009] text-[#edf5e8]">
      <header className="sticky top-0 z-50 border-b border-[#17301f] bg-[#041009]/92 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1440px] items-stretch justify-between px-4 sm:px-6 lg:px-10">
          <Link href="/" className="flex items-center gap-3 pr-4" aria-label="StockSense home">
            <span className="flex h-7 w-7 items-center justify-center bg-[#1ad96b] font-mono text-[13px] font-bold text-[#03130a] shadow-[0_0_24px_rgba(26,217,107,0.35)]">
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

          <nav className="hidden items-stretch md:flex" aria-label="Primary">
            {navItems.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative flex items-center px-3 text-[13px] xl:px-5 font-medium transition-colors ${
                    active ? 'text-[#f4fbf0]' : 'text-[#8aa391] hover:text-[#dce8dc]'
                  }`}
                >
                  {item.label}
                  <span
                    className={`absolute inset-x-3 bottom-0 h-px xl:inset-x-5 ${
                      active ? 'bg-[#1ad96b]' : 'bg-transparent'
                    }`}
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 pl-3">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="flex items-center gap-2 border border-[#245233] bg-[#07140b] px-3 py-2 text-xs font-medium text-[#b7c6b8] transition-colors hover:border-[#1ad96b] hover:text-[#f4fbf0]"
              aria-label="Open command palette"
            >
              <Search className="h-3.5 w-3.5 text-[#1ad96b]" />
              <span className="hidden sm:inline">Search</span>
              <span className="hidden items-center gap-0.5 font-mono text-[10px] text-[#718474] lg:flex">
                <Command className="h-3 w-3" />K
              </span>
            </button>
            {accountEmail ? (
              <button
                type="button"
                onClick={async () => {
                  await signOut().catch(() => undefined);
                  setAccountEmail(null);
                  router.push('/signin');
                  router.refresh();
                }}
                className="hidden border border-[#245233] px-3 py-2 text-xs font-medium text-[#b7c6b8] transition-colors hover:border-[#ff4d47] hover:text-[#f4fbf0] sm:block"
                title={accountEmail}
              >
                Sign out
              </button>
            ) : (
              <span className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8aa391] xl:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-[#1ad96b]" />
                Guardrail
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="border-b border-[#0e2015] bg-[#07140b]">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-[#718474] sm:px-6 sm:text-[10px] lg:px-10">
          <span>
            <span className="text-[#1ad96b]">Green</span> opportunity ·{' '}
            <span className="text-[#ff4d47]">Red</span> risk
          </span>
          <span className="text-right">
            Live search <span className="text-[#1ad96b]">Portfolio</span>
          </span>
        </div>
      </div>

      <main key={pathname} className="page-enter pb-24 md:pb-0">
        {children}
      </main>

      <nav className="fixed bottom-0 left-0 z-40 grid w-full grid-cols-5 border-t border-[#17301f] bg-[#041009]/95 backdrop-blur-xl md:hidden">
        {navItems.filter((item) => ['Dashboard','Trade Check','Journal','Portfolio','Workspace'].includes(item.label)).map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center gap-1 px-1 py-3 text-[10px] font-medium ${
                active ? 'text-[#f4fbf0]' : 'text-[#718474]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label}</span>
              <span
                className={`absolute inset-x-8 top-0 h-px ${
                  active ? 'bg-[#1ad96b]' : 'bg-transparent'
                }`}
              />
            </Link>
          );
        })}
      </nav>

      {paletteOpen ? (
        <div
          className="command-backdrop fixed inset-0 z-[100] flex items-start justify-center px-4 pt-20 sm:pt-28"
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          onMouseDown={() => setPaletteOpen(false)}
        >
          <div
            className="signal-glow w-full max-w-xl border border-[#245233] bg-[#07140b]"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-[#17301f] px-4 py-4">
              <Search className="h-5 w-5 shrink-0 text-[#1ad96b]" />
              <input
                ref={commandInputRef}
                value={commandQuery}
                onChange={(event) => {
                  setCommandQuery(event.target.value);
                  setActiveCommand(0);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault();
                    setActiveCommand((index) =>
                      Math.min(index + 1, filteredActions.length - 1)
                    );
                  }
                  if (event.key === 'ArrowUp') {
                    event.preventDefault();
                    setActiveCommand((index) => Math.max(index - 1, 0));
                  }
                  if (event.key === 'Enter' && filteredActions[activeCommand]) {
                    runCommand(filteredActions[activeCommand].href);
                  }
                }}
                placeholder="Jump to a page or live symbol…"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-[#f4fbf0] outline-none placeholder:text-[#5d6f61]"
                aria-label="Command search"
              />
              <button
                type="button"
                onClick={() => setPaletteOpen(false)}
                className="border border-[#17301f] p-1.5 text-[#8aa391] hover:border-[#ff4d47] hover:text-[#ff4d47]"
                aria-label="Close command palette"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[52vh] overflow-y-auto p-2">
              {filteredActions.length ? (
                filteredActions.map((action, index) => (
                  <button
                    key={action.href}
                    type="button"
                    onMouseEnter={() => setActiveCommand(index)}
                    onClick={() => runCommand(action.href)}
                    className={`flex w-full items-center justify-between gap-4 px-3 py-3 text-left transition-colors ${
                      index === activeCommand ? 'bg-[#0a1f11]' : 'bg-transparent'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-sm font-medium text-[#f4fbf0]">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            action.kind === 'Symbol' ? 'bg-[#1ad96b]' : 'bg-[#ff4d47]'
                          }`}
                        />
                        {action.label}
                      </span>
                      <span className="mt-1 block truncate text-xs text-[#8aa391]">
                        {action.detail}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#718474]">
                      {action.kind}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-3 py-8 text-center text-sm text-[#8aa391]">
                  No matching page or symbol.
                </p>
              )}
            </div>
            <div className="border-t border-[#17301f] px-4 py-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
              ↑↓ navigate · Enter open · Esc close
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
