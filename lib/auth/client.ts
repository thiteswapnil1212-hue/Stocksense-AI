'use client';

export interface AccountStatus {
  configured: boolean;
  user: { id: string; email: string | null; name: string | null } | null;
}

export async function fetchAccountStatus(): Promise<AccountStatus> {
  try {
    const response = await fetch('/api/account/status', { cache: 'no-store' });
    if (!response.ok) return { configured: false, user: null };
    return (await response.json()) as AccountStatus;
  } catch {
    return { configured: false, user: null };
  }
}

async function authPost(path: string, body: Record<string, unknown>) {
  const response = await fetch(`/api/auth/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => ({}))) as {
    message?: string;
    error?: string | { message?: string };
    url?: string;
    redirect?: boolean;
  };
  if (!response.ok) {
    const message =
      payload.message ??
      (typeof payload.error === 'string' ? payload.error : payload.error?.message) ??
      'Authentication failed.';
    throw new Error(message);
  }
  return payload;
}

export async function signUpWithEmail(email: string, password: string) {
  const name = email.split('@')[0]?.trim() || 'StockSense trader';
  return authPost('sign-up/email', { name, email, password, callbackURL: '/trade-check' });
}

export async function signInWithEmail(email: string, password: string) {
  return authPost('sign-in/email', { email, password, callbackURL: '/trade-check' });
}

export async function signInWithGoogle() {
  const payload = await authPost('sign-in/social', {
    provider: 'google',
    callbackURL: '/trade-check',
  });
  if (payload.url) window.location.href = payload.url;
}

export async function signOut() {
  await authPost('sign-out', {});
}

export const isGoogleAuthEnabled =
  process.env.NEXT_PUBLIC_NEON_GOOGLE_ENABLED === 'true';
