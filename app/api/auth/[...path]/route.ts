import { proxyNeonAuth } from '../../../../lib/auth/server';
import { getClientIp } from '../../../../lib/server/api';
import { consumeRateLimit } from '../../../../lib/server/redis';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function handler(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
) {
  const rate = await consumeRateLimit(`neon-auth:${getClientIp(request)}`, 60, 600);
  if (!rate.allowed) {
    return Response.json(
      { error: 'Too many authentication attempts. Try again later.' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfterSeconds) } },
    );
  }
  const { path } = await context.params;
  return proxyNeonAuth(request, path);
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
