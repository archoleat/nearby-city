import { readFileSync } from 'node:fs';
import type { Sql } from 'postgres';
import { problems } from './errors.ts';
import type { LookupResult, Match } from './types.ts';

const QUERY = readFileSync(new URL('../sql/resolve.sql', import.meta.url), 'utf8');

const resolve = async (
  db: Sql,
  ip: string,
  area: number,
  requestId: string,
): Promise<LookupResult> => {
  try {
    const [row] = await db.unsafe<Match[]>(QUERY, [ip, area]);

    if (!row || (row.error && !(row.error in problems))) {
      throw new Error('Unexpected result');
    }

    return { row, code: row.error };
  } catch (reason) {
    const code =
      reason instanceof Error && 'code' in reason ? String(reason.code) : 'UNKNOWN';

    console.error(JSON.stringify({ requestId, code }));

    if (code === '57014') return { code: 'LOOKUP_TIMEOUT', row: null };

    return {
      code: /^(08|53300|57P|ECONN|ENOTFOUND|CONNECT|CONNECTION|ETIMEDOUT)/.test(code)
        ? 'DATABASE_UNAVAILABLE'
        : 'INTERNAL_ERROR',
      row: null,
    };
  }
};

export { resolve };
