import { NextResponse } from 'next/server';
import { getSessionUser, isNeonAuthConfigured, type NeonAuthUser } from '../auth/server';
import { getClientIp } from './api';
import { consumeRateLimit } from './redis';

export type AccountGuard =
  | { ok: true; user: NeonAuthUser }
  | { ok: false; response: NextResponse };

export async function requireAccountUser(
  request: Request,
  bucket: string,
  limit = 120,
): Promise<AccountGuard> {
  if (!isNeonAuthConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Account mode is not configured. Local demo mode remains available.' },
        { status: 503 },
      ),
    };
  }
  const rate = await consumeRateLimit(
    `account:${bucket}:${getClientIp(request)}`,
    limit,
    600,
  );
  if (!rate.allowed) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Too many requests. Try again later.' },
        { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
      ),
    };
  }
  const user = await getSessionUser(request);
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Sign in required.' }, { status: 401 }),
    };
  }
  return { ok: true, user };
}

export function accountError(error: unknown) {
  console.error('Account data error:', error);
  return NextResponse.json(
    { error: 'Account data could not be loaded or saved. Check the Neon migration, then retry.' },
    { status: 502 },
  );
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 1_000_000) throw new Error('Request body too large.');
  return JSON.parse(text) as unknown;
}
