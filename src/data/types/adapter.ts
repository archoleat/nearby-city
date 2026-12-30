import type { City } from './city.ts';

type CityAdapter = {
  findCity: (geonameId: number) => Promise<City | null | undefined>;
  findMajorCities: (
    countryCode: string,
    minPopulation: number,
  ) => Promise<readonly City[]>;
};

type NearbyCityOptions = CityAdapter & {
  minPopulation?: number;
  cacheSize?: number;
  cacheTtlMs?: number;
};

export type { CityAdapter, NearbyCityOptions };
