import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';

import type { Parameters } from '#types/parameters.ts';
import { createResolver } from '#utils/create-resolver.ts';
import { sendHeaders } from '#utils/send-headers.ts';
import { sendJson } from '#utils/send-json.ts';
import { validateRequest } from '#utils/validate-request.ts';

const createNearbyCityServer = async (parameters: Parameters) => {
  const resolver = await createResolver(parameters);

  const server = createServer(async (req, res) => {
    const url = new URL(`http://localhost/${req.url?.slice(1)}`);
    const internal = url.pathname === '/internal/headers';
    const requestId = randomUUID();

    if (url.pathname === '/ready' && req.method === 'GET') {
      res.setHeader('Cache-Control', 'no-store');
      res.writeHead((await resolver.isReady()) ? 204 : 503).end();

      return;
    }

    const request: ReturnType<typeof validateRequest> =
      internal || url.pathname === '/v1/resolve'
        ? validateRequest(url, req.method)
        : { code: 'ROUTE_NOT_FOUND' };

    const result = await resolver.resolve(request, requestId);

    res.setHeader('X-Request-Id', requestId);
    res.setHeader('Cache-Control', 'private, no-store');

    if (result.code === 'METHOD_NOT_ALLOWED') {
      res.setHeader('Allow', 'GET');
    }

    if (internal) {
      return sendHeaders(res, result);
    }

    sendJson(res, result, requestId, resolver.area);
  });

  server.once('close', resolver.close);

  return server;
};

export { createNearbyCityServer };
export type { Parameters };
