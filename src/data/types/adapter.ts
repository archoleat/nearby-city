import type { City } from './city.ts';

type CityAdapter = {
  findCity: (geonameId: number) => Promise<City | null | undefined>;
  findMajorCities: (
    countryCode: string,
    minPopulation: number,
  ) => Promise<readonly City[]>;
};

type GeoNamesDatabase = {
  query: (text: string, values: (string | number)[]) => Promise<{ rows: City[] }>;
};

type NearbyCityOptions = (CityAdapter | { database: GeoNamesDatabase }) & {
  minPopulation?: number;
  cacheSize?: number;
  cacheTtlMs?: number;
};

export type { CityAdapter, GeoNamesDatabase, NearbyCityOptions };
