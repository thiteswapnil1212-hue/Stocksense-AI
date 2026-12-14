'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { VideoBackground } from '../../components/VideoBackground';

export default function SignInPage() {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[#09090b]">
      <VideoBackground overlay="auth" />

      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(34,211,238,0.08),transparent_35%)]" />

      <div className="relative z-10 flex min-h-screen items-center justify-center px-4 py-10 sm:px-6">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-md rounded-2xl border border-white/[0.09] bg-black/40 p-6 text-center shadow-2xl shadow-black/40 backdrop-blur-2xl sm:p-8"
        >
          <div className="mx-auto mb-7 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-400/20 bg-cyan-400/10 text-xl font-bold tracking-tight text-cyan-300">
            SS
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            StockSense AI demo
          </h1>

          <div className="mt-6 flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-left text-sm leading-6 text-amber-100">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Accounts and sign-in are not connected yet. This demo does not
              collect credentials or create a session.
            </p>
          </div>

          <Link
            href="/"
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-300/20 bg-cyan-400 px-6 py-3.5 text-sm font-semibold text-black transition hover:bg-cyan-300"
          >
            Continue to demo
            <ArrowRight className="h-4 w-4" />
          </Link>

          <p className="mt-5 text-xs leading-5 text-zinc-500">
            Dashboard, portfolio, and workspace values are sample data. Stock
            search on the Portfolio page uses live market data.
          </p>
        </motion.section>
      </div>
    </main>
  );
}
