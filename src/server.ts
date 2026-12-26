import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { createLookup } from './create-lookup.ts';
import { connect } from './db.ts';
import { isReady } from './is-ready.ts';
import { sendHeaders } from './send-headers.ts';
import { sendJson } from './send-json.ts';
import { validateRequest } from './validate-request.ts';

const db = connect();
const area = Number(process.env.MIN_AREA_KM2 ?? 30);

if (!Number.isFinite(area) || area < 0) throw new Error('Invalid MIN_AREA_KM2');

const ttl = Number(process.env.CACHE_TTL_MS ?? 30000);

if (!Number.isSafeInteger(ttl) || ttl < 0) throw new Error('Invalid CACHE_TTL_MS');

const lookup = await createLookup(db, area, ttl);

const server = createServer(async (req, res) => {
  const url = new URL('http://localhost/' + req.url?.slice(1));
  const internal = url.pathname === '/internal/headers';
  const requestId = randomUUID();

  if (url.pathname === '/ready' && req.method === 'GET') {
    res.setHeader('Cache-Control', 'no-store');
    res.writeHead((await isReady(db)) ? 204 : 503).end();

    return;
  }

  const request =
    internal || url.pathname === '/v1/resolve'
      ? validateRequest(url, req.method)
      : ({ code: 'ROUTE_NOT_FOUND' } as const);
  const result =
    'code' in request
      ? { code: request.code, row: null }
      : await lookup(request.ip, requestId);

  res.setHeader('X-Request-Id', requestId);
  res.setHeader('Cache-Control', 'private, no-store');

  if (result.code === 'METHOD_NOT_ALLOWED') res.setHeader('Allow', 'GET');

  if (internal) return sendHeaders(res, result);

  sendJson(res, result, requestId, area);
});

server.listen(Number(process.env.PORT ?? 8090), process.env.HOST ?? '127.0.0.1');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(() => void db.end()));
}
