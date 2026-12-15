import { isIP, BlockList } from 'node:net';
import { readFileSync } from 'node:fs';
import { connect } from './db.ts';
export const db = connect();
import type { Match } from './types.ts';
import { problems } from './errors.ts';
const query = readFileSync(new URL('../sql/resolve.sql', import.meta.url), 'utf8');
const local = new BlockList();
local.addSubnet('10.0.0.0', 8);
local.addSubnet('172.16.0.0', 12);
local.addSubnet('192.168.0.0', 16);
local.addSubnet('127.0.0.0', 8);
local.addSubnet('169.254.0.0', 16);
local.addSubnet('fc00::', 7, 'ipv6');
local.addSubnet('fe80::', 10, 'ipv6');
local.addAddress('::1', 'ipv6');

const unsupported = new BlockList();
unsupported.addSubnet('0.0.0.0', 8);
unsupported.addSubnet('224.0.0.0', 3);
unsupported.addAddress('::', 'ipv6');
unsupported.addSubnet('ff00::', 8, 'ipv6');

export async function resolve(ip: string, area: number, requestId: string) {
  const family = isIP(ip);
  if (!family || ip.includes('%')) return { error: 'INVALID_IP' } as const;
  if (local.check(ip, family === 4 ? 'ipv4' : 'ipv6'))
    return { error: 'PRIVATE_IP' } as const;
  if (unsupported.check(ip, family === 4 ? 'ipv4' : 'ipv6'))
    return { error: 'UNSUPPORTED_IP' } as const;
  try {
    const [row] = await db.unsafe<Match[]>(query, [ip, area]);
    if (!row || (row.error && !(row.error in problems)))
      throw new Error('Unexpected result');
    return row;
  } catch (reason) {
    const code =
      reason instanceof Error && 'code' in reason ? String(reason.code) : 'UNKNOWN';
    console.error(JSON.stringify({ requestId, code }));
    if (code === '57014') return { error: 'LOOKUP_TIMEOUT' } as const;
    return {
      error: /^(08|53300|57P|ECONN|ENOTFOUND|CONNECT|CONNECTION|ETIMEDOUT)/.test(
        code,
      )
        ? 'DATABASE_UNAVAILABLE'
        : 'INTERNAL_ERROR',
    } as const;
  }
}
