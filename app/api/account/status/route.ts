import { NextResponse } from 'next/server';
import { getSessionUser, isNeonAuthConfigured } from '../../../../lib/auth/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const configured = isNeonAuthConfigured();
  const user = configured ? await getSessionUser(request) : null;
  return NextResponse.json(
    { configured, user },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
