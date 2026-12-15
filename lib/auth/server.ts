// Neon Managed Better Auth integration for Next.js 15.
// The current @neon/auth SDK requires Next.js >= 16, so StockSense proxies
// the Better Auth HTTP API same-origin instead of forcing a major upgrade.
// When the app moves to Next.js 16 this file can be swapped for
// createNeonAuth() from @neon/auth/next/server without changing env vars.

export interface NeonAuthUser {
  id: string;
  email: string | null;
  name: string | null;
}

const ALLOWED_PATHS = new Set([
  'sign-up/email',
  'sign-in/email',
  'sign-in/social',
  'sign-out',
  'get-session',
]);

export function neonAuthBaseUrl(): string | null {
  const raw = process.env.NEON_AUTH_BASE_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost') return null;
    return raw.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function isNeonAuthConfigured(): boolean {
  const secret = process.env.NEON_AUTH_COOKIE_SECRET?.trim() ?? '';
  return Boolean(
    neonAuthBaseUrl() &&
      process.env.DATABASE_URL?.trim() &&
      secret.length >= 32,
  );
}

export function isAllowedAuthPath(path: string): boolean {
  return ALLOWED_PATHS.has(path.replace(/^\/+|\/+$/g, ''));
}

function rewriteSetCookie(cookie: string): string {
  // Cookies must be stored for the StockSense origin, not the Neon auth host.
  const parts = cookie
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part && !/^domain=/i.test(part) && !/^path=/i.test(part));
  parts.push('Path=/');
  return parts.join('; ');
}

export async function proxyNeonAuth(
  request: Request,
  pathSegments: string[],
): Promise<Response> {
  const baseUrl = neonAuthBaseUrl();
  const path = pathSegments.join('/');
  if (!isNeonAuthConfigured() || !baseUrl) {
    return Response.json(
      { error: 'Authentication is not configured in this environment.' },
      { status: 503 },
    );
  }
  if (!isAllowedAuthPath(path)) {
    return Response.json({ error: 'Unknown auth endpoint.' }, { status: 404 });
  }

  const incoming = new URL(request.url);
  const upstreamUrl = `${baseUrl}/${path}${incoming.search}`;
  const headers = new Headers();
  for (const name of ['content-type', 'cookie', 'origin', 'referer', 'user-agent']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has('origin')) headers.set('origin', incoming.origin);

  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body: hasBody ? await request.text() : undefined,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return Response.json(
      { error: 'Authentication service could not be reached.' },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  const contentType = upstream.headers.get('content-type');
  if (contentType) responseHeaders.set('content-type', contentType);
  const location = upstream.headers.get('location');
  if (location) responseHeaders.set('location', location);
  const setCookies =
    typeof upstream.headers.getSetCookie === 'function'
      ? upstream.headers.getSetCookie()
      : [upstream.headers.get('set-cookie')].filter(Boolean) as string[];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', rewriteSetCookie(cookie));
  }
  responseHeaders.set('cache-control', 'no-store');

  return new Response(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  });
}

function pickUser(payload: unknown): NeonAuthUser | null {
  if (!payload || typeof payload !== 'object') return null;
  const record = payload as Record<string, unknown>;
  const candidates = [record.user, (record.data as Record<string, unknown> | undefined)?.user, record];
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'object') {
      const user = candidate as Record<string, unknown>;
      if (typeof user.id === 'string' && user.id) {
        return {
          id: user.id,
          email: typeof user.email === 'string' ? user.email : null,
          name: typeof user.name === 'string' ? user.name : null,
        };
      }
    }
  }
  return null;
}

export async function getSessionUser(request: Request): Promise<NeonAuthUser | null> {
  const baseUrl = neonAuthBaseUrl();
  const cookie = request.headers.get('cookie');
  if (!isNeonAuthConfigured() || !baseUrl || !cookie) return null;
  try {
    const response = await fetch(`${baseUrl}/get-session`, {
      headers: {
        cookie,
        origin: new URL(request.url).origin,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return null;
    return pickUser(await response.json().catch(() => null));
  } catch {
    return null;
  }
}
