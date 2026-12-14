import Link from 'next/link';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { AuthCard } from '../../components/AuthCard';

export default function SignUpPage() {
  return (
    <AuthCard
      modeLabel="Sign up"
      headline="Accounts"
      headlineMuted="come later."
      intro="A real account needs real authentication, secure storage and a personal portfolio behind it. None of that is connected yet, so StockSense does not fake the form."
      title="Accounts are not available yet"
      subtitle="No account, password or personal portfolio is created from this page. Explore the demo first; live company lookup is already available in Portfolio."
    >
      <div className="flex gap-3 border-l-2 border-[#1ad96b] bg-[#0a1f11] p-4 text-sm leading-6 text-[#dce8dc]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#1ad96b]" />
        <p>
          Sign-up stays disabled until real authentication and user data
          storage are connected.
        </p>
      </div>

      <Link
        href="/"
        className="mt-6 flex w-full items-center justify-center gap-2 bg-[#1ad96b] px-6 py-3.5 text-sm font-semibold text-[#03130a] transition-colors hover:bg-[#4be584]"
      >
        Continue to demo
        <ArrowRight className="h-4 w-4" />
      </Link>

      <p className="mt-5 text-center text-sm text-[#8aa391]">
        Already exploring the demo?{' '}
        <Link href="/signin" className="text-[#1ad96b] transition-colors hover:text-[#4be584]">
          View sign-in status
        </Link>
      </p>
    </AuthCard>
  );
}
