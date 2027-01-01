import { PGlite } from '@electric-sql/pglite';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from 'bun:test';

import { createNearbyCity } from '#src/index.ts';

describe('GeoNames database', () => {
  const database = new PGlite();
  const query = spyOn(database, 'query');

  beforeAll(async () => {
    await database.exec(`
      CREATE TABLE geoname (
        geonameid integer PRIMARY KEY,
        name text,
        country varchar(2),
        fclass char(1),
        latitude numeric,
        longitude numeric,
        population bigint
      );

      INSERT INTO geoname VALUES
        (1, 'Origin', 'GE', 'P', 0, 0, 500),
        (2, 'Nearest', 'GE', 'P', 0, 1, 100000),
        (3, 'Farther', 'GE', 'P', 0, 2, 200000),
        (4, 'Region', 'GE', 'A', 0, 0.1, 300000),
        (5, 'Across the border', 'TR', 'P', 0, 0.2, 150000),
        (6, 'Small town', 'GE', 'P', 0, 0.3, 99999);
    `);
  });

  beforeEach(() => {
    query.mockClear();
  });

  afterAll(async () => {
    query.mockRestore();

    await database.close();
  });

  test('looks up a header lazily and reuses the cached result', async () => {
    const nearbyCity = createNearbyCity({ database });
    const request = new Request('https://example.com', {
      headers: { 'X-City-ID': '1' },
    });

    expect(await nearbyCity(null)).toBeNull();
    expect(await nearbyCity('1 OR 1=1')).toBeNull();
    expect(query).not.toHaveBeenCalled();

    const city = await nearbyCity(request.headers.get('X-City-ID'));

    expect(city).toEqual({
      geonameId: 2,
      name: 'Nearest',
      countryCode: 'GE',
      distanceKm: 111.2,
    });
    expect(await nearbyCity(1)).toEqual(city);
    expect(query).toHaveBeenCalledTimes(2);
  });

  test('returns a qualifying origin without loading candidates', async () => {
    const nearbyCity = createNearbyCity({ database });

    expect(await nearbyCity('2')).toEqual({
      geonameId: 2,
      name: 'Nearest',
      countryCode: 'GE',
      distanceKm: 0,
    });
    expect(query).toHaveBeenCalledTimes(1);
  });

  test('ignores non-populated features and unknown IDs', async () => {
    const nearbyCity = createNearbyCity({ database });

    expect(await nearbyCity('4')).toBeNull();
    expect(await nearbyCity('999')).toBeNull();
    expect(await nearbyCity(Number.MAX_SAFE_INTEGER)).toBeNull();
  });

  test('uses the configured population threshold within the country', async () => {
    const nearbyCity = createNearbyCity({ database, minPopulation: 200_000 });

    expect((await nearbyCity(1))?.geonameId).toBe(3);
    expect(await nearbyCity(5)).toBeNull();
  });
});
