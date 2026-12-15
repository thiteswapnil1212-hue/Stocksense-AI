import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const auth = require('../.test-build-auth/server.js');

test('auth proxy allowlist only exposes known Better Auth endpoints', () => {
  assert.equal(auth.isAllowedAuthPath('sign-in/email'), true);
  assert.equal(auth.isAllowedAuthPath('sign-up/email'), true);
  assert.equal(auth.isAllowedAuthPath('get-session'), true);
  assert.equal(auth.isAllowedAuthPath('admin/list-users'), false);
  assert.equal(auth.isAllowedAuthPath('../sign-in/email'), false);
  assert.equal(auth.isAllowedAuthPath(''), false);
});

test('neon auth configured requires base URL, database URL and 32+ char secret', () => {
  const saved = { ...process.env };
  try {
    delete process.env.NEON_AUTH_BASE_URL;
    delete process.env.DATABASE_URL;
    delete process.env.NEON_AUTH_COOKIE_SECRET;
    assert.equal(auth.isNeonAuthConfigured(), false);

    process.env.NEON_AUTH_BASE_URL = 'https://ep-example.neonauth.aws.neon.tech/neondb/auth';
    process.env.DATABASE_URL = 'postgresql://user:pass@host/db?sslmode=require';
    process.env.NEON_AUTH_COOKIE_SECRET = 'short';
    assert.equal(auth.isNeonAuthConfigured(), false);

    process.env.NEON_AUTH_COOKIE_SECRET = 'x'.repeat(32);
    assert.equal(auth.isNeonAuthConfigured(), true);

    process.env.NEON_AUTH_BASE_URL = 'http://evil.example.com/auth';
    assert.equal(auth.isNeonAuthConfigured(), false);
  } finally {
    process.env = saved;
  }
});

test('session lookup returns null without cookie or configuration', async () => {
  const saved = { ...process.env };
  try {
    delete process.env.NEON_AUTH_BASE_URL;
    delete process.env.DATABASE_URL;
    delete process.env.NEON_AUTH_COOKIE_SECRET;
    const user = await auth.getSessionUser(
      new Request('http://localhost/api/account/status'),
    );
    assert.equal(user, null);
  } finally {
    process.env = saved;
  }
});
