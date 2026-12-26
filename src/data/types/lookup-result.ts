import type { ErrorCode } from './error-code.ts';
import type { Match } from './match.ts';

type LookupResult =
  { code: ErrorCode; row: null } | { code: ErrorCode | null; row: Match };

export type { LookupResult };
