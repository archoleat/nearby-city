import type {
  CityAdapter,
  GeoNamesDatabase,
  NearbyCityOptions,
} from '#types/adapter.ts';
import type { City, NearbyCity } from '#types/city.ts';
import { createCache } from '#utils/create-cache.ts';
import { createGeoNamesAdapter } from '#utils/create-geonames-adapter.ts';
import { loadCity } from '#utils/load-city.ts';

const createNearbyCity = (options: NearbyCityOptions) => {
  const {
    minPopulation = 100_000,
    cacheSize = 1000,
    cacheTtlMs = 300_000,
  } = options;
  const adapter =
    'findCity' in options ? options : createGeoNamesAdapter(options.database);

  if (
    typeof adapter.findCity !== 'function' ||
    typeof adapter.findMajorCities !== 'function'
  ) {
    throw new TypeError('Expected findCity and findMajorCities functions');
  }

  for (const [name, value] of Object.entries({
    minPopulation,
    cacheSize,
    cacheTtlMs,
  })) {
    if (!Number.isSafeInteger(value) || value < 0) {
      throw new RangeError(`Invalid ${name}`);
    }
  }

  const cache = createCache(cacheSize, cacheTtlMs);
  const pending = new Map<number, Promise<NearbyCity | null>>();

  return async (
    cityId: string | number | null | undefined,
  ): Promise<NearbyCity | null> => {
    if (typeof cityId === 'string' && !/^[1-9]\d*$/.test(cityId)) {
      return null;
    }

    const id = typeof cityId === 'string' ? Number(cityId) : cityId;

    if (id == null || !Number.isSafeInteger(id) || id <= 0) {
      return null;
    }

    const cached = cache.get(id);

    if (cached) {
      return { ...cached };
    }

    const active = pending.get(id);

    if (active) {
      const city = await active;

      return city && { ...city };
    }

    const lookup = loadCity(adapter, id, minPopulation);

    if (cacheTtlMs === 0 || pending.size >= cacheSize) {
      return lookup;
    }

    pending.set(id, lookup);

    try {
      const city = await lookup;

      if (city) {
        cache.set(id, city);
      }

      return city && { ...city };
    } finally {
      pending.delete(id);
    }
  };
};

export { createNearbyCity };
export type { City, CityAdapter, GeoNamesDatabase, NearbyCity, NearbyCityOptions };
