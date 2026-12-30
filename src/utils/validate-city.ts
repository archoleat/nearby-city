import type { City } from '../data/types/city.ts';

const validateCity = (city: City) => {
  if (
    !Number.isSafeInteger(city.geonameId) ||
    city.geonameId <= 0 ||
    typeof city.name !== 'string' ||
    !city.name.trim() ||
    typeof city.countryCode !== 'string' ||
    !/^[A-Z]{2}$/.test(city.countryCode) ||
    !Number.isFinite(city.latitude) ||
    Math.abs(city.latitude) > 90 ||
    !Number.isFinite(city.longitude) ||
    Math.abs(city.longitude) > 180 ||
    !Number.isSafeInteger(city.population) ||
    city.population < 0
  ) {
    throw new TypeError(`Invalid city with GeoNames ID ${city.geonameId}`);
  }
};

export { validateCity };
