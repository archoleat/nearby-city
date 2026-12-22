import type { problems } from './errors.ts';
export type ErrorCode = keyof typeof problems;
export interface Match {
  country_code: string | null;
  country_name: string | null;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy_km: number | null;
  name: string | null;
  lat: number | null;
  lon: number | null;
  km: number | null;
  error: ErrorCode | null;
}

export type LookupResult =
  { code: ErrorCode; row: null } | { code: ErrorCode | null; row: Match };
