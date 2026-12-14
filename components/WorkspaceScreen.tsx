'use client';

import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, History, Lock, Send } from 'lucide-react';

const sessions = [
  {
    title: 'NVIDIA vs AMD alpha', time: '2m ago', reportTitle: 'GPU sector divergence', priority: 'High priority',
    prompt: 'Compare NVIDIA (NVDA) vs AMD technical strength and identify immediate divergence risk for the next trading window.',
    response: 'Sample analysis only. This static response did not process live order flow, RSI divergence, or call-put ratios. NVDA maintains dominant institutional accumulation, whereas AMD is exhibiting early-stage exhaustion patterns on the 4H timeframe.',
    scores: [{ label: 'NVIDIA (NVDA)', value: 88.4 }, { label: 'AMD (AMD)', value: 64.1 }],
    risk: '7.2', riskLabel: 'Divergence risk', bars: [30, 40, 20, 50, 35, 45, 28, 52, 38, 58, 44, 64], overlay: 'Volatility overlay · NVDA / AMD'
  },
  {
    title: 'Crypto liquidity analysis', time: '1h ago', reportTitle: 'Crypto liquidity pressure', priority: 'Watch closely',
    prompt: 'Where is crypto liquidity thinning, and which sample signals would make the next move fragile?',
    response: 'Sample analysis only. Liquidity is shown as a static demo pattern: green strength is concentrated in large caps, while red pressure rises in thinner pairs. No live order book or exchange feed is connected.',
    scores: [{ label: 'BTC liquidity', value: 76.8 }, { label: 'Altcoin depth', value: 48.3 }],
    risk: '6.4', riskLabel: 'Liquidity risk', bars: [58, 46, 64, 42, 55, 38, 62, 44, 70, 50, 66, 48], overlay: 'Liquidity overlay · BTC / Altcoins'
  },
  {
    title: 'Fed minutes impact', time: 'Yesterday', reportTitle: 'Rates sensitivity map', priority: 'Macro sample',
    prompt: 'Which sectors look most sensitive if rate expectations move after the Fed minutes?',
    response: 'Sample analysis only. Growth names carry the green momentum in this static example, while rate-sensitive defensives show red pressure. This is not calculated from live macro or market data.',
    scores: [{ label: 'Growth resilience', value: 71.5 }, { label: 'Defensive pressure', value: 57.9 }],
    risk: '5.8', riskLabel: 'Macro risk', bars: [36, 52, 44, 60, 48, 66, 54, 72, 58, 68, 62, 74], overlay: 'Sensitivity overlay · Growth / Defensive'
  },
];

const marketVitals = [
  { label: 'S&P 500', value: '+0.42%', positive: true },
  { label: 'NASDAQ', value: '+1.18%', positive: true },
  { label: 'VIX', value: '-2.05%', positive: false },
];



function SessionRow({
  title,
  time,
  active,
  onSelect,
}: {
  title: string;
  time: string;
  active: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`w-full border-l-2 px-4 py-3.5 text-left transition-colors hover:bg-[#0a1f11] ${
        active ? 'border-[#1ad96b] bg-[#0a1f11]' : 'border-[#17301f] bg-transparent'
      }`}
    >
      <p className={`text-sm font-medium leading-5 ${active ? 'text-[#f4fbf0]' : 'text-[#b7c6b8]'}`}>
        {title}
      </p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
        {time} · Sample
      </p>
    </button>
  );
}

export function WorkspaceScreen() {
  const [activeSession, setActiveSession] = useState(0);
  const session = sessions[activeSession];

  return (
    <div className="bg-[#041009] text-[#edf5e8]">
      <main className="mx-auto max-w-[1440px] px-4 pb-16 pt-8 sm:px-6 lg:px-10 lg:pt-12">
        <section className="grid gap-8 border-b border-[#17301f] pb-10 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <p className="terminal-label">Workspace</p>
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b]">
                Sample research session
              </span>
            </div>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.02] tracking-[-0.045em] text-[#f4fbf0] sm:text-6xl">
              Ask better
              <span className="block text-[#718474]">questions.</span>
            </h1>
            <p className="mt-5 max-w-xl text-[15px] leading-7 text-[#a8b8aa]">
              Select a sample session to see the report state change. The workspace
              model, saved sessions and command input are not connected yet.
            </p>
          </div>

          <div className="border-l border-[#17301f] pl-5 sm:pl-7">
            <p className="terminal-label">Session status</p>
            <p className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[#f4fbf0] sm:text-4xl">
              Demo only
            </p>
            <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-5">
              <div>
                <dt className="terminal-label">Model</dt>
                <dd className="mt-1.5 text-sm text-[#edf5e8]">Not connected</dd>
              </div>
              <div>
                <dt className="terminal-label">Saved sessions</dt>
                <dd className="mt-1.5 text-sm text-[#edf5e8]">Sample list</dd>
              </div>
              <div>
                <dt className="terminal-label">Live data</dt>
                <dd className="mt-1.5 text-sm text-[#1ad96b]">Portfolio lookup</dd>
              </div>
              <div>
                <dt className="terminal-label">Execution</dt>
                <dd className="mt-1.5 text-sm text-[#edf5e8]">Disabled</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="grid gap-10 py-10 xl:grid-cols-[280px_minmax(0,1fr)_300px]">
          <aside className="min-w-0">
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="terminal-label">Sessions</p>
                <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-[#f4fbf0]">
                  Sample history
                </h2>
              </div>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1ad96b]">
                Select one
              </span>
            </div>
            <div className="mt-6 divide-y divide-[#0e2015] border-y border-[#17301f]">
              {sessions.map((item, index) => (
                <SessionRow key={item.title} title={item.title} time={item.time} active={index === activeSession} onSelect={() => setActiveSession(index)} />
              ))}
            </div>
            <div className="mt-7 border-l-2 border-[#1ad96b] pl-4">
              <p className="text-sm font-medium text-[#f4fbf0]">No live model is running</p>
              <p className="mt-2 text-sm leading-6 text-[#8aa391]">
                Session names and timestamps are sample content until user
                accounts and saved research are connected.
              </p>
            </div>
          </aside>

          <article className="min-w-0 border-t border-[#17301f] pt-10 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="terminal-label">Sample report</p>
                <h2 className="mt-2 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0] sm:text-3xl">
                  {session.reportTitle}
                </h2>
              </div>
              <span className="border border-[#245233] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#b7c6b8]">
                {session.priority} · Sample
              </span>
            </div>

            <blockquote className="mt-8 border-l-2 border-[#245233] pl-5 text-[15px] italic leading-7 text-[#dce8dc]">
“{session.prompt}”
              <footer className="mt-3 font-mono text-[10px] not-italic uppercase tracking-[0.16em] text-[#5d6f61]">
                Sample prompt · {session.time}
              </footer>
            </blockquote>

            <div className="mt-9 border border-[#17301f] bg-[#07140b] p-5 sm:p-7">
              <p className="terminal-label text-[#1ad96b]">Sample StockSense response</p>
              <p className="mt-4 text-[15px] leading-7 text-[#dce8dc]">
{session.response}
              </p>

              <div className="mt-8 grid gap-8 border-t border-[#122619] pt-7 md:grid-cols-2">
                <div>
                  <p className="terminal-label">Strength scores · 0–100</p>
                  <div className="mt-5 space-y-6">
                    {session.scores.map((score, index) => (
                      <div key={score.label}>
                        <div className="flex items-baseline justify-between gap-4">
                          <span className="text-sm text-[#dce8dc]">{score.label}</span>
                          <span className={`terminal-number text-sm ${index === 0 ? 'text-[#1ad96b]' : 'text-[#ff4d47]'}`}>
                            {score.value.toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-2 h-px bg-[#17301f]">
                          <div className={`h-px ${index === 0 ? 'bg-[#1ad96b]' : 'bg-[#ff4d47]'}`} style={{ width: `${score.value}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#122619] pt-7 md:border-l md:border-t-0 md:pl-8 md:pt-0">
                  <p className="terminal-label">{session.riskLabel}</p>
                  <p className="terminal-number mt-4 text-5xl font-medium text-[#f4fbf0]">
                    {session.risk}<span className="text-lg text-[#5d6f61]">/10</span>
                  </p>
                  <p className="mt-3 text-sm leading-6 text-[#8aa391]">
                    Sample risk score. It is not calculated from live market data.
                  </p>
                </div>
              </div>

              <div className="mt-8 border-t border-[#122619] pt-7">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <p className="terminal-label">{session.overlay}</p>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
                    Sample bars
                  </p>
                </div>
                <div className="mt-5 flex h-44 items-end gap-2 border-b border-[#17301f]">
                  {session.bars.map((height, index) => (
                    <div
                      key={`${height}-${index}`}
                      className={`flex-1 ${index % 2 === 0 ? 'bg-[#1ad96b]/55' : 'bg-[#ff4d47]/45'}`}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <div className="flex justify-between pt-3 font-mono text-[10px] uppercase tracking-[0.16em] text-[#5d6f61]">
                  <span>Open</span>
                  <span>Mid-session</span>
                  <span>Close</span>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-x-7 gap-y-3 border-t border-[#122619] pt-5 text-sm text-[#b7c6b8]">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#1ad96b]" />
                  Sample signal
                </span>
                <span className="inline-flex items-center gap-2">
                  <History className="h-4 w-4 text-[#8aa391]" />
                  Static demo data
                </span>
              </div>
            </div>

            <div className="mt-6 border border-[#17301f] bg-[#020805] px-4 py-4">
              <div className="flex items-center gap-3">
                <span className="hidden shrink-0 font-mono text-[10px] uppercase tracking-[0.18em] text-[#1ad96b] sm:inline">
                  StockSense CLI &gt;
                </span>
                <input
                  disabled
                  className="min-w-0 flex-1 cursor-not-allowed bg-transparent font-mono text-sm text-[#edf5e8] outline-none placeholder:text-[#5d6f61]"
                  placeholder="Workspace AI is not connected yet"
                  aria-label="Workspace command"
                />
                <button
                  disabled
                  title="Demo control — not connected yet"
                  className="shrink-0 cursor-not-allowed border border-[#17301f] p-2 text-[#5d6f61] opacity-60"
                  aria-label="Send command"
                  type="button"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </article>

          <aside className="min-w-0 border-t border-[#17301f] pt-10 xl:border-l xl:border-t-0 xl:pl-10 xl:pt-0">
            <p className="terminal-label">Sample market vitals</p>
            <h2 className="mt-2 text-xl font-semibold tracking-[-0.025em] text-[#f4fbf0]">
              Index snapshot
            </h2>
            <dl className="mt-6 divide-y divide-[#122619] border-y border-[#17301f]">
              {marketVitals.map((item) => (
                <div key={item.label} className="flex items-center justify-between gap-4 py-4">
                  <dt className="text-sm text-[#dce8dc]">{item.label}</dt>
                  <dd
                    className={`inline-flex items-center gap-1 font-mono text-sm ${
                      item.positive ? 'text-[#1ad96b]' : 'text-[#ff4d47]'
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
              <p className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[#f4fbf0]">
                Not connected
              </p>
              <p className="mt-3 text-sm leading-6 text-[#8aa391]">
                No neural activity, live inference or secure execution
                environment is running in this demo.
              </p>
            </div>

            <div className="mt-8 border-l-2 border-[#1ad96b] pl-4">
              <p className="inline-flex items-center gap-2 text-sm font-medium text-[#f4fbf0]">
                <Lock className="h-4 w-4 text-[#1ad96b]" />
                Demo workspace
              </p>
              <p className="mt-2 text-sm leading-6 text-[#8aa391]">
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
