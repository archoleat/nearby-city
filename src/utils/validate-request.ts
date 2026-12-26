import type { ErrorCode } from '#types/error-code.ts';
import { validateIp } from '#utils/validate-ip.ts';

const validateRequest = (
  url: URL,
  method: string | undefined,
): { code: ErrorCode } | { ip: string } => {
  if (method !== 'GET') {
    return { code: 'METHOD_NOT_ALLOWED' };
  }

  const ips = url.searchParams.getAll('ip');

  const [ip] = ips;

  if (ips.length > 1) {
    return { code: 'DUPLICATE_IP' };
  }

  return validateIp(ip);
};

export { validateRequest };
