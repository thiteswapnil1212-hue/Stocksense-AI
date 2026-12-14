import Link from 'next/link';
import { AuthCard } from '../../components/AuthCard';
import { AuthForm } from '../../components/AuthForm';
import { isSupabaseConfigured } from '../../lib/supabase/client';

export default function SignInPage() {
  return (
    <AuthCard
      modeLabel="Sign in"
      headline="Your rules."
      headlineMuted="Before your trade."
      intro="Sign in to load your own risk budget, checked plans and audit trail. StockSense checks your plan; it does not give tips or place orders."
      title={isSupabaseConfigured ? 'Sign in to StockSense' : 'Authentication setup required'}
      subtitle={
        isSupabaseConfigured
          ? 'Use your StockSense account email and password.'
          : 'Supabase is not configured in this environment. No credentials are collected until real authentication is connected.'
      }
    >
      <AuthForm mode="signin" />
      <p className="mt-5 text-center text-sm text-[#8aa391]">
        New to StockSense?{' '}
        <Link href="/signup" className="text-[#1ad96b] transition-colors hover:text-[#4be584]">
          Create account
        </Link>
      </p>
    </AuthCard>
  );
}
