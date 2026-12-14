'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { getSupabaseBrowserClient, isSupabaseConfigured } from '../lib/supabase/client';

export function AuthForm({ mode }: { mode: 'signin' | 'signup' }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isSupabaseConfigured) {
    return (
      <div>
        <div className="flex gap-3 border-l-2 border-[#ff4d47] bg-[#1f0a09] p-4 text-sm leading-6 text-[#f0d9d7]">
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#ff4d47]" />
          <p>
            Supabase is not configured in this environment, so no email or
            password is collected here. Add the public Supabase URL and anon
            key, run the Phase 0 migration, then real authentication will
            activate. Until then, Trade Check runs in clearly labelled local
            demo mode.
          </p>
        </div>
        <Link
          href="/trade-check"
          className="mt-6 flex w-full items-center justify-center gap-2 bg-[#1ad96b] px-6 py-3.5 text-sm font-semibold text-[#03130a] transition-colors hover:bg-[#4be584]"
        >
          Open local Trade Check demo
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: `${window.location.origin}/trade-check` },
        });
        if (signUpError) throw signUpError;
        if (data.session) {
          router.push('/trade-check');
          router.refresh();
        } else {
          setStatus('Account created. Check your email to confirm, then sign in.');
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        router.push('/trade-check');
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor={`${mode}-email`} className="terminal-label">
          Email
        </label>
        <input
          id={`${mode}-email`}
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="mt-2 w-full border border-[#245233] bg-[#020805] px-4 py-3 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]"
        />
      </div>
      <div>
        <label htmlFor={`${mode}-password`} className="terminal-label">
          Password
        </label>
        <input
          id={`${mode}-password`}
          type="password"
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
          minLength={8}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="mt-2 w-full border border-[#245233] bg-[#020805] px-4 py-3 text-sm text-[#f4fbf0] outline-none focus:border-[#1ad96b]"
        />
      </div>
      {error ? (
        <p role="alert" className="border-l-2 border-[#ff4d47] bg-[#1f0a09] p-3 text-sm text-[#f0d9d7]">
          {error}
        </p>
      ) : null}
      {status ? (
        <p role="status" className="border-l-2 border-[#1ad96b] bg-[#0a1f11] p-3 text-sm text-[#dce8dc]">
          {status}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 bg-[#1ad96b] px-6 py-3.5 text-sm font-semibold text-[#03130a] transition-colors hover:bg-[#4be584] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {busy ? 'Working…' : mode === 'signup' ? 'Create account' : 'Sign in'}
        <ArrowRight className="h-4 w-4" />
      </button>
      <p className="text-xs leading-5 text-[#8aa391]">
        Authentication is handled by Supabase. StockSense never asks for your
        broker password or TOTP.
      </p>
    </form>
  );
}
