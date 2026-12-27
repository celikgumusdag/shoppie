import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

/** A real Postgres, in memory, with `supabase/setup.sql` applied to it. */
export async function startSupabase() {
  const db = new PGlite();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated;');
  await db.exec(readFileSync('supabase/setup.sql', 'utf8'));

  /** Calls a function the way the app does: as an anonymous visitor. */
  async function rpc(name: string, body: Record<string, unknown>): Promise<unknown> {
    const names = Object.keys(body);
    const values = names.map((key) => {
      const value = body[key];
      return value !== null && typeof value === 'object' ? JSON.stringify(value) : value;
    });
    const args = names.map((key, i) => `${key} => $${i + 1}`).join(', ');
    return db.transaction(async (tx) => {
      await tx.exec('SET LOCAL ROLE anon');
      const { rows } = await tx.query<{ r: unknown }>(
        `SELECT public.${name}(${args}) AS r`,
        values,
      );
      // A void function gives an empty text; Supabase answers those without a body.
      return rows[0]?.r === '' ? undefined : (rows[0]?.r ?? null);
    });
  }
  return { db, rpc };
}
