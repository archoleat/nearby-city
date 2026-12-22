import { isIP } from 'node:net';
import type { ErrorCode } from './types.ts';
import { LOCAL, UNSUPPORTED } from './ip-ranges.ts';

const validateRequest = (
  url: URL,
  method: string | undefined,
): { code: ErrorCode } | { ip: string } => {
  if (method !== 'GET') return { code: 'METHOD_NOT_ALLOWED' };

  const ips = url.searchParams.getAll('ip');

  if (!ips.length) return { code: 'MISSING_IP' };

  if (ips.length > 1) return { code: 'DUPLICATE_IP' };

  const [ip] = ips;
  const family = isIP(ip);

  if (!family || ip.includes('%')) return { code: 'INVALID_IP' };

  const type = family === 4 ? 'ipv4' : 'ipv6';

  if (LOCAL.check(ip, type)) return { code: 'PRIVATE_IP' };

  if (UNSUPPORTED.check(ip, type)) return { code: 'UNSUPPORTED_IP' };

  return { ip };
};

export { validateRequest };
