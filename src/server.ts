import { createServer } from 'node:http';
import { db, resolve } from './resolve.ts';
import { problem } from './problem.ts';
import { randomUUID } from 'node:crypto';

const area = Number(process.env.MIN_AREA_KM2 ?? 30);
if (!Number.isFinite(area) || area < 0) throw new Error('Invalid MIN_AREA_KM2');
const server = createServer(async (req, res) => {
  const url = new URL('http://localhost/' + req.url?.slice(1));
  const internal = url.pathname === '/internal/headers';
  const requestId = randomUUID();
  if (url.pathname === '/ready' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    try {
      const [state] = await db`
        SELECT EXISTS(SELECT FROM networks)
          AND EXISTS(SELECT FROM cities) AS ready
      `;
      res.writeHead(state.ready ? 204 : 503).end();
    } catch {
      res.writeHead(503).end();
    }
    return;
  }
  const ips = url.searchParams.getAll('ip');
  const invalid =
    !internal && url.pathname !== '/v1/resolve'
      ? 'ROUTE_NOT_FOUND'
      : req.method !== 'GET'
        ? 'METHOD_NOT_ALLOWED'
        : !ips.length
          ? 'MISSING_IP'
          : ips.length > 1
            ? 'DUPLICATE_IP'
            : null;
  const result = invalid
    ? ({ error: invalid } as const)
    : await resolve(ips[0], area, requestId);
  const row = 'name' in result ? result : null;
  const code = result.error;
  res.setHeader('X-Request-Id', requestId);
  res.setHeader('Cache-Control', 'private, no-store');
  if (code === 'METHOD_NOT_ALLOWED') res.setHeader('Allow', 'GET');
  if (internal) {
    const headers = {
      'X-Country-Code': row?.country_code,
      'X-Country-Name': row?.country_name,
      'X-City': row?.city,
      'X-Latitude': row?.latitude,
      'X-Longitude': row?.longitude,
      'X-Accuracy-Km': row?.accuracy_km,
      'X-Nearest-Big-City': row?.name,
      'X-Nearest-Big-City-Latitude': row?.lat,
      'X-Nearest-Big-City-Longitude': row?.lon,
      'X-Nearest-Big-City-Distance': row?.km,
      'X-Geo-Error': code,
    };
    for (const [key, value] of Object.entries(headers)) {
      if (value != null) res.setHeader(key, encodeURIComponent(String(value)));
    }
    res.writeHead(204).end();
    return;
  }
  const metadata: Record<string, string> = {};
  if (row?.country_code) metadata.countryCode = row.country_code;
  if (code === 'NO_NEARBY_BIG_CITY') metadata.minAreaKm2 = String(area);
  const failure = code ? problem(code, requestId, metadata) : null;
  if (failure?.error.retryable) res.setHeader('Retry-After', '1');
  res.writeHead(failure?.status ?? 200, {
    'Content-Type': failure
      ? 'application/problem+json'
      : 'application/json; charset=utf-8',
  });
  res.end(
    JSON.stringify({
      ...failure,
      success: !failure,
      country: row?.country_code
        ? { code: row.country_code, name: row.country_name }
        : null,
      city:
        row?.city || row?.latitude != null
          ? {
              name: row.city,
              latitude: row.latitude,
              longitude: row.longitude,
              accuracyRadiusKm: row.accuracy_km,
            }
          : null,
      nearestBigCity: row?.name
        ? {
            name: row.name,
            latitude: row.lat,
            longitude: row.lon,
            distanceKm: row.km,
          }
        : null,
      error: failure?.error ?? null,
    }),
  );
});
server.listen(Number(process.env.PORT ?? 8090), process.env.HOST ?? '127.0.0.1');
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void db.end()));
}
