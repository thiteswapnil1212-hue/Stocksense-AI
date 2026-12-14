'use client';

import { ArrowDownRight, ArrowUpRight, CheckCircle2, History, Lock, Send } from 'lucide-react';

const sessions = [
  { title: 'NVIDIA vs AMD alpha', time: '2m ago', active: true },
  { title: 'Crypto liquidity analysis', time: '1h ago', active: false },
  { title: 'Fed minutes impact', time: 'Yesterday', active: false },
];

const marketVitals = [
  { label: 'S&P 500', value: '+0.42%', positive: true },
  { label: 'NASDAQ', value: '+1.18%', positive: true },
  { label: 'VIX', value: '-2.05%', positive: false },
];

const strengthScores = [
  { label: 'NVIDIA (NVDA)', value: '88.4', width: '88.4%', tone: 'bg-[#e8b34b]', text: 'text-[#e8b34b]' },
  { label: 'AMD (AMD)', value: '64.1', width: '64.1%', tone: 'bg-[#d97757]', text: 'text-[#d97757]' },
];

function SessionRow({
  title,
  time,
  active,
}: {
  title: string;
  time: string;
  active: boolean;
}) {
  return (
    <div
      className={`border-l-2 px-4 py-3.5 ${
        active ? 'border-[#e8b34b] bg-[#12150f]' : 'border-[#262a22] bg-transparent'
      }`}
    >
      <p className={`text-sm font-medium leading-5 ${active ? 'text-[#f2eee3]' : 'text-[#b8b3a6]'}`}>
        {title}
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
        {time} · Sample
      </p>
    </div>
  );
}

export function WorkspaceScreen() {
  return (
    <div className="bg-[#0b0c0a] text-[#ece8df]">
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <section className="grid gap-8 border-b border-[#262a22] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="terminal-label">Workspace</p>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e8b34b]">
                Sample research session
              </span>
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f2eee3] sm:text-6xl">
              Ask better
              <span className="block text-[#777c6e]">questions.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a9a698]">
              This is a static example of a research session. The workspace
              model, saved sessions and command input are not connected yet.
            </p>
          </div>

          <div className="border-l border-[#262a22] pl-5 sm:pl-7">
            <p className="terminal-label">Session status</p>
            <p className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#f2eee3] sm:text-4xl">
              Demo only
            </p>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5">
              <div>
                <dt className="terminal-label">Model</dt>
                <dd className="mt-1.5 text-sm text-[#ece8df]">Not connected</dd>
              </div>
              <div>
                <dt className="terminal-label">Saved sessions</dt>
                <dd className="mt-1.5 text-sm text-[#ece8df]">Sample list</dd>
              </div>
              <div>
                <dt className="terminal-label">Live data</dt>
                <dd className="mt-1.5 text-sm text-[#e8b34b]">Portfolio lookup</dd>
              </div>
              <div>
                <dt className="terminal-label">Execution</dt>
                <dd className="mt-1.5 text-sm text-[#ece8df]">Disabled</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="grid gap-10 py-10 xl:grid-cols-[280px_minmax(0,1fr)_300px]">
          <aside className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="terminal-label">Sessions</p>
                <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-[#f2eee3]">
                  Sample history
                </h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                Static
              </span>
            </div>
            <div className="mt-6 divide-y divide-[#1d201a] border-y border-[#262a22]">
              {sessions.map((session) => (
                <SessionRow key={session.title} {...session} />
              ))}
            </div>
            <div className="mt-7 border-l-2 border-[#e8b34b] pl-4">
              <p className="text-sm font-medium text-[#f2eee3]">No live model is running</p>
              <p className="mt-2 text-sm leading-6 text-[#83887a]">
                Session names and timestamps are sample content until user
                accounts and saved research are connected.
              </p>
            </div>
          </aside>

          <article className="min-w-0 border-t border-[#262a22] pt-10 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="terminal-label">Sample report</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3] sm:text-3xl">
                  GPU sector divergence
                </h2>
              </div>
              <span className="border border-[#343a2e] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#b8b3a6]">
                High priority · Sample
              </span>
            </div>

            <blockquote className="mt-8 border-l-2 border-[#343a2e] pl-5 text-[15px] italic leading-7 text-[#d8d2c4]">
              “Compare NVIDIA (NVDA) vs AMD technical strength and identify
              immediate divergence risk for the next trading window.”
              <footer className="mt-3 font-mono text-[10px] not-italic uppercase tracking-[0.16em] text-[#62675b]">
                Sample prompt · 10:42 AM
              </footer>
            </blockquote>

            <div className="mt-9 border border-[#262a22] bg-[#0e100d] p-5 sm:p-7">
              <p className="terminal-label text-[#e8b34b]">Sample StockSense response</p>
              <p className="mt-4 text-[15px] leading-7 text-[#d8d2c4]">
                Sample analysis only. This static response did not process
                live order flow, RSI divergence, or call-put ratios. NVDA
                maintains dominant institutional accumulation, whereas AMD is
                exhibiting early-stage exhaustion patterns on the 4H timeframe.
              </p>

              <div className="mt-8 grid gap-8 border-t border-[#20241d] pt-7 md:grid-cols-2">
                <div>
                  <p className="terminal-label">Strength scores · 0–100</p>
                  <div className="mt-5 space-y-6">
                    {strengthScores.map((score) => (
                      <div key={score.label}>
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="text-sm text-[#d8d2c4]">{score.label}</span>
                          <span className={`terminal-number text-sm ${score.text}`}>
                            {score.value}
                          </span>
                        </div>
                        <div className="mt-2 h-px bg-[#262a22]">
                          <div className={`h-px ${score.tone}`} style={{ width: score.width }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#20241d] pt-7 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                  <p className="terminal-label">Divergence risk</p>
                  <p className="terminal-number mt-4 text-5xl font-medium text-[#f2eee3]">
                    7.2<span className="text-lg text-[#62675b]">/10</span>
                  </p>
                  <p className="mt-3 text-sm leading-6 text-[#83887a]">
                    Sample correlation-break score. It is not calculated from
                    live market data.
                  </p>
                </div>
              </div>

              <div className="mt-8 border-t border-[#20241d] pt-7">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <p className="terminal-label">Volatility overlay · NVDA / AMD</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                    Sample bars
                  </p>
                </div>
                <div className="mt-5 flex h-44 items-end gap-2 border-b border-[#262a22]">
                  {[30, 40, 20, 50, 35, 45, 28, 52, 38, 58, 44, 64].map((height, index) => (
                    <div
                      key={`${height}-${index}`}
                      className={`flex-1 ${index % 2 === 0 ? 'bg-[#e8b34b]/55' : 'bg-[#d97757]/45'}`}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <div className="flex justify-between pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#62675b]">
                  <span>Open</span>
                  <span>Mid-session</span>
                  <span>Close</span>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#20241d] pt-5 text-sm text-[#b8b3a6]">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#e8b34b]" />
                  Sample signal
                </span>
                <span className="inline-flex items-center gap-2">
                  <History className="h-4 w-4 text-[#83887a]" />
                  Static demo data
                </span>
              </div>
            </div>

            <div className="mt-6 border border-[#262a22] bg-[#080907] px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-[#e8b34b] sm:inline">
                  StockSense CLI &gt;
                </span>
                <input
                  disabled
                  className="min-w-0 flex-1 cursor-not-allowed bg-transparent font-mono text-sm text-[#ece8df] outline-none placeholder:text-[#62675b]"
                  placeholder="Workspace AI is not connected yet"
                  aria-label="Workspace command"
                />
                <button
                  disabled
                  title="Demo control — not connected yet"
                  className="shrink-0 cursor-not-allowed border border-[#262a22] p-2 text-[#62675b] opacity-60"
                  aria-label="Send command"
                  type="button"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </article>

          <aside className="min-w-0 border-t border-[#262a22] pt-10 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <p className="terminal-label">Sample market vitals</p>
            <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-[#f2eee3]">
              Index snapshot
            </h2>
            <dl className="mt-6 divide-y divide-[#20241d] border-y border-[#262a22]">
              {marketVitals.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4 py-4">
                  <dt className="text-sm text-[#d8d2c4]">{item.label}</dt>
                  <dd
                    className={`inline-flex items-center gap-1 font-mono text-sm ${
                      item.positive ? 'text-[#9bc53d]' : 'text-[#d97757]'
                    }`}
                  >
                    {item.positive ? (
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    ) : (
                      <ArrowDownRight className="h-3.5 w-3.5" />
                    )}
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-8">
              <p className="terminal-label">Model status</p>
              <p className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#f2eee3]">
                Not connected
              </p>
              <p className="mt-3 text-sm leading-6 text-[#83887a]">
                No neural activity, live inference or secure execution
                environment is running in this demo.
              </p>
            </div>

            <div className="mt-8 border-l-2 border-[#e8b34b] pl-4">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[#f2eee3]">
                <Lock className="h-4 w-4 text-[#e8b34b]" />
                Demo workspace
              </p>
              <p className="mt-2 text-sm leading-6 text-[#83887a]">
                Nothing entered here is saved or sent. The command field is
                disabled until the workspace backend exists.
              </p>
            </div>
          </aside>
        </section>
      </main>
    </div>
  );
}
