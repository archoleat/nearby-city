import type { ServerResponse } from 'node:http';

import type { LookupResult } from '#types/lookup-result.ts';
import { problem } from '#utils/problem.ts';

const sendJson = (
  res: ServerResponse,
  { code, row }: LookupResult,
  requestId: string,
  area: number,
) => {
  const metadata: Record<string, string> = {};

  if (row?.country_code) {
    metadata.countryCode = row.country_code;
  }

  if (code === 'NO_NEARBY_BIG_CITY') {
    metadata.minAreaKm2 = String(area);
  }

  const failure = code ? problem(code, requestId, metadata) : null;

  if (failure?.error.retryable) {
    res.setHeader('Retry-After', '1');
  }

  res.writeHead(failure?.status ?? 200, {
    'Content-Type': failure
      ? 'application/problem+json'
      : 'application/json; charset=utf-8',
  });

  res.end(
    JSON.stringify({
      ...failure,
      city:
        row?.city || row?.latitude != null
          ? {
              accuracyRadiusKm: row.accuracy_km,
              latitude: row.latitude,
              longitude: row.longitude,
              name: row.city,
            }
          : null,
      country: row?.country_code
        ? { code: row.country_code, name: row.country_name }
        : null,
      error: failure?.error ?? null,
      nearestBigCity: row?.name
        ? {
            distanceKm: row.km,
            latitude: row.lat,
            longitude: row.lon,
            name: row.name,
          }
        : null,
      success: !failure,
    }),
  );
};

export { sendJson };
