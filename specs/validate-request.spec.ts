import { describe, expect, test as spec } from 'bun:test';

import type { ErrorCode } from '#types/error-code.ts';
import { validateRequest } from '#utils/validate-request.ts';

const testCases = [
  ['GET', '', 'MISSING_IP'],
  ['POST', '', 'METHOD_NOT_ALLOWED'],
  ['GET', '?ip=&ip=::1', 'DUPLICATE_IP'],
  ['GET', '?ip=', 'INVALID_IP'],
  ['GET', '?ip=fe80::1%25en0', 'INVALID_IP'],
  ['GET', '?ip=127.0.0.1', 'PRIVATE_IP'],
  ['GET', '?ip=ff02::1', 'UNSUPPORTED_IP'],
] satisfies [string, string, ErrorCode][];

describe('validateRequest', () => {
  testCases.forEach(([method, query, code]) => {
    spec(`should return ${code} for ${method} /v1/resolve${query}`, () => {
      const url = new URL(`http://localhost/v1/resolve${query}`);

      expect(validateRequest(url, method)).toEqual({ code });
    });
  });
});
