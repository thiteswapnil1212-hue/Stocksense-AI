import Link from 'next/link';
import { AuthCard } from '../../components/AuthCard';
import { AuthForm } from '../../components/AuthForm';
import { isSupabaseConfigured } from '../../lib/supabase/client';

export default function SignUpPage() {
  return (
    <AuthCard
      modeLabel="Sign up"
      headline="Build your"
      headlineMuted="risk memory."
      intro="Create an account to save your risk rules, checked plans, overrides and agent audit trail separately from every other trader."
      title={isSupabaseConfigured ? 'Create your account' : 'Authentication setup required'}
      subtitle={
        isSupabaseConfigured
          ? 'After sign-up, set your risk profile and check your first plan.'
          : 'Supabase is not configured in this environment. No account or password is collected until real authentication is connected.'
      }
    >
      <AuthForm mode="signup" />
      <p className="mt-5 text-center text-sm text-[#8aa391]">
        Already have an account?{' '}
        <Link href="/signin" className="text-[#1ad96b] transition-colors hover:text-[#4be584]">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
