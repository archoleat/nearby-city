import { describe, expect, test as spec } from 'bun:test';

import type { ErrorCode } from '#types/error-code.ts';

import { createNearbyCity } from '../src/index.ts';

const parameters = {
  cacheTtlMs: 0,
  databaseUrl: 'postgres://localhost:1/unused',
};

describe('createNearbyCity', () => {
  spec('should validate options before connecting', async () => {
    await expect(
      createNearbyCity({ ...parameters, minAreaKm2: -1 }),
    ).rejects.toThrow('MIN_AREA_KM2');
    await expect(
      createNearbyCity({ ...parameters, cacheTtlMs: 0.5 }),
    ).rejects.toThrow('CACHE_TTL_MS');
  });

  spec('should validate addresses without querying the database', async () => {
    const client = await createNearbyCity(parameters);

    try {
      for (const [ip, code] of [
        ['bad', 'INVALID_IP'],
        ['::1', 'PRIVATE_IP'],
        ['224.0.0.1', 'UNSUPPORTED_IP'],
      ] satisfies [string, ErrorCode][]) {
        const result = await client.resolve(ip);

        expect(result.success).toBe(false);
        expect(result.error?.code).toBe(code);
        expect(result.error?.retryable).toBe(false);
      }
    } finally {
      await client.close();
    }
  });

  spec('should close once and reject subsequent lookups', async () => {
    const client = await createNearbyCity(parameters);

    await Promise.all([client.close(), client.close()]);

    await expect(client.resolve('192.0.2.1')).rejects.toThrow('closed');
  });
});
