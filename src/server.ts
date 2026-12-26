import { createNearbyCityServer } from '#src/index.ts';

const { CACHE_TTL_MS, DATABASE_URL, HOST, MIN_AREA_KM2, PORT } = process.env;

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is required');
}

const server = await createNearbyCityServer({
  cacheTtlMs: Number(CACHE_TTL_MS ?? 30000),
  databaseUrl: DATABASE_URL,
  minAreaKm2: Number(MIN_AREA_KM2 ?? 30),
});

server.listen(Number(PORT ?? 8090), HOST ?? '127.0.0.1');

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close());
}
