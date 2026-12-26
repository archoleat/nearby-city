import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

import { connect } from '#database/connect.ts';
import { isReady } from '#database/is-ready.ts';
import type { Parameters } from '#types/parameters.ts';
import { createLookup } from '#utils/create-lookup.ts';
import { sendHeaders } from '#utils/send-headers.ts';
import { sendJson } from '#utils/send-json.ts';
import { validateRequest } from '#utils/validate-request.ts';

const createNearbyCityServer = async (parameters: Parameters) => {
  const { cacheTtlMs: ttl = 30000, databaseUrl, minAreaKm2: area = 30 } = parameters;

  if (!Number.isFinite(area) || area < 0) {
    throw new Error('Invalid MIN_AREA_KM2');
  }

  if (!Number.isSafeInteger(ttl) || ttl < 0) {
    throw new Error('Invalid CACHE_TTL_MS');
  }

  const db = connect(databaseUrl);

  const { dispose, lookup } = await createLookup(db, area, ttl);

  const server = createServer(async (req, res) => {
    const url = new URL(`http://localhost/${req.url?.slice(1)}`);
    const internal = url.pathname === '/internal/headers';
    const requestId = randomUUID();

    if (url.pathname === '/ready' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      res.writeHead((await isReady(db)) ? 204 : 503).end();

      return;
    }

    const request: ReturnType<typeof validateRequest> =
      internal || url.pathname === '/v1/resolve'
        ? validateRequest(url, req.method)
        : { code: 'ROUTE_NOT_FOUND' };

    const result =
      'code' in request
        ? { code: request.code, row: null }
        : await lookup(request.ip, requestId);

    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'private, no-store');

    if (result.code === 'METHOD_NOT_ALLOWED') {
      res.setHeader('Allow', 'GET');
    }

    if (internal) {
      return sendHeaders(res, result);
    }

    sendJson(res, result, requestId, area);
  });

  server.once('close', () => {
    dispose();

    void db.end();
  });

  return server;
};

export { createNearbyCityServer };
export type { Parameters };
