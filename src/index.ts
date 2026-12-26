import { randomUUID } from 'node:crypto';

import { PROBLEMS } from '#config/problems.ts';
import type { Parameters } from '#types/parameters.ts';
import type { Result } from '#types/result.ts';
import { createResolver } from '#utils/create-resolver.ts';
import { location } from '#utils/location.ts';
import { validateIp } from '#utils/validate-ip.ts';

const createNearbyCity = async (parameters: Parameters) => {
  const resolver = await createResolver(parameters);

  const resolve = async (ip: string): Promise<Result> => {
    const { code, row } = await resolver.resolve(validateIp(ip), randomUUID());
    const { city, country, nearestBigCity } = location(row);

    if (code) {
      const [status, , message] = PROBLEMS[code];

      return {
        city,
        country,
        error: { code, message, retryable: status === 503 },
        nearestBigCity: null,
        success: false,
      };
    }

    if (!country || !nearestBigCity) {
      throw new Error('Incomplete city result');
    }

    return { city, country, nearestBigCity, error: null, success: true };
  };

  return { resolve, close: resolver.close };
};

const createNearbyCityServer = async (parameters: Parameters) => {
  const http = await import('./http.ts');

  return http.createNearbyCityServer(parameters);
};

export { createNearbyCity, createNearbyCityServer };
export type { Parameters, Result };
