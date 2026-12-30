import type { CityAdapter } from '../data/types/adapter.ts';
import type { NearbyCity } from '../data/types/city.ts';
import { findNearest } from './find-nearest.ts';
import { validateCity } from './validate-city.ts';

const loadCity = async (
  adapter: CityAdapter,
  id: number,
  minPopulation: number,
): Promise<NearbyCity | null> => {
  const origin = await adapter.findCity(id);

  if (origin == null) {
    return null;
  }

  validateCity(origin);

  if (origin.geonameId !== id) {
    throw new TypeError(`Expected GeoNames ID ${id}, got ${origin.geonameId}`);
  }

  if (origin.population >= minPopulation) {
    const { geonameId, name, countryCode } = origin;

    return { geonameId, name, countryCode, distanceKm: 0 };
  }

  const cities = await adapter.findMajorCities(origin.countryCode, minPopulation);

  return findNearest(origin, cities, minPopulation);
};

export { loadCity };
