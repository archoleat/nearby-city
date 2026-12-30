import type { City, NearbyCity } from './data/types/city.ts';
import { findNearest } from './utils/find-nearest.ts';
import { validateCity } from './utils/validate-city.ts';

const createNearbyCity = (cities: readonly City[], minPopulation = 100_000) => {
  if (!Number.isSafeInteger(minPopulation) || minPopulation < 0) {
    throw new RangeError('Invalid minimum population');
  }

  const byId = new Map<number, City>();
  const byCountry = new Map<string, City[]>();
  const cache = new Map<number, NearbyCity | null>();

  for (const city of cities) {
    validateCity(city);

    if (byId.has(city.geonameId)) {
      throw new Error(`Duplicate GeoNames ID: ${city.geonameId}`);
    }

    const row = { ...city };

    byId.set(row.geonameId, row);

    if (row.population >= minPopulation) {
      const candidates = byCountry.get(row.countryCode) ?? [];

      candidates.push(row);
      byCountry.set(row.countryCode, candidates);
    }
  }

  return (cityId: string | number | null | undefined): NearbyCity | null => {
    if (typeof cityId === 'string' && !/^[1-9]\d*$/.test(cityId)) {
      return null;
    }

    const id = typeof cityId === 'string' ? Number(cityId) : cityId;
    const origin = id == null ? undefined : byId.get(id);

    if (!origin) {
      return null;
    }

    let result = cache.get(origin.geonameId);

    if (result === undefined) {
      result = findNearest(origin, byCountry.get(origin.countryCode) ?? []);
      cache.set(origin.geonameId, result);
    }

    return result && { ...result };
  };
};

export { createNearbyCity };
export type { City, NearbyCity };
