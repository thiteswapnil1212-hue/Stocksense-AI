import Link from 'next/link';
import { ArrowRight, ShieldAlert } from 'lucide-react';
import { AuthCard } from '../../components/AuthCard';

export default function SignInPage() {
  return (
    <AuthCard
      modeLabel="Sign in"
      headline="No account."
      headlineMuted="No theatre."
      intro="StockSense is a demo terminal right now. There is no sign-in form to fill, no password to hand over, and no session pretending to exist."
      title="Sign-in is not connected"
      subtitle="Accounts and authentication will arrive with real user data storage. Until then, the demo is open and clearly labelled."
    >
      <div className="flex gap-3 border-l-2 border-[#1ad96b] bg-[#0a1f11] p-4 text-sm leading-6 text-[#dce8dc]">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#1ad96b]" />
        <p>
          This page does not collect credentials or create a session. If a
          future version asks for a password, it will be through real
          authentication.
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
        Looking for account creation?{' '}
        <Link href="/signup" className="text-[#1ad96b] transition-colors hover:text-[#4be584]">
          View sign-up status
        </Link>
      </p>
    </AuthCard>
  );
}
