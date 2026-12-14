'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { AuthCard } from '../../components/AuthCard';

export default function SignUpPage() {
  return (
    <main className="min-h-screen bg-[#050816] px-6 py-10 text-white sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-80px)] max-w-5xl items-center justify-center">
        <AuthCard
          title="Accounts are not available yet"
          subtitle="StockSense AI is currently a demo. No account, password, or personal portfolio is created."
        >
          <div className="flex gap-3 rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm leading-6 text-amber-100">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
            <p>
              Sign-up is disabled until real authentication and user data
              storage are connected.
            </p>
          </div>

          <motion.div whileHover={{ y: -2 }} transition={{ duration: 0.15 }}>
            <Link
              href="/"
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-full bg-sky-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
            >
              Continue to demo
              <ArrowRight className="h-4 w-4" />
            </Link>
          </motion.div>

          <p className="mt-6 text-center text-sm text-slate-400">
            Already exploring the demo?{' '}
            <Link
              href="/signin"
              className="text-sky-300 transition hover:text-sky-200"
            >
              View sign-in status
            </Link>
          </p>
        </AuthCard>
      </div>
    </main>
  );
}
