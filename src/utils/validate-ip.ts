import { isIP } from 'node:net';

import { LOCAL, UNSUPPORTED } from '#config/ip-ranges.ts';
import type { ErrorCode } from '#types/error-code.ts';

const validateIp = (
  ip: string | undefined,
): { code: ErrorCode } | { ip: string } => {
  if (ip === undefined) {
    return { code: 'MISSING_IP' };
  }

  const family = typeof ip === 'string' ? isIP(ip) : 0;

  if (!family || ip.includes('%')) {
    return { code: 'INVALID_IP' };
  }

  const type = family === 4 ? 'ipv4' : 'ipv6';

  if (LOCAL.check(ip, type)) {
    return { code: 'PRIVATE_IP' };
  }

  if (UNSUPPORTED.check(ip, type)) {
    return { code: 'UNSUPPORTED_IP' };
  }

  return { ip };
};

export { validateIp };
