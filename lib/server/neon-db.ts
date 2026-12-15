import { neon, type NeonQueryFunction } from '@neondatabase/serverless';

// Server-only Neon Postgres access. DATABASE_URL is a secret and must never
// be exposed to the browser; every query below is scoped by the verified
// session user id in the account API routes.

let cached: NeonQueryFunction<false, false> | null = null;

export function isNeonDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getNeonSql(): NeonQueryFunction<false, false> | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!cached) cached = neon(url);
  return cached;
}

export type SqlRow = Record<string, unknown>;

export async function queryRows(
  text: string,
  params: unknown[],
): Promise<SqlRow[]> {
  const sql = getNeonSql();
  if (!sql) throw new Error('Neon database is not configured.');
  const rows = await sql.query(text, params);
  return rows as SqlRow[];
}
