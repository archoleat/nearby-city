import { describe, expect, mock, test } from 'bun:test';

import { type City, createNearbyCity } from '../src/index.ts';

const origin: City = {
  geonameId: 1,
  name: 'Origin',
  countryCode: 'GE',
  latitude: 0,
  longitude: 0,
  population: 500,
};

const major = {
  ...origin,
  geonameId: 2,
  name: 'Major',
  longitude: 1,
  population: 100_000,
};

describe('createNearbyCity', () => {
  test('loads only the requested origin and its country on demand', async () => {
    const findCity = mock(async (id: number) => (id === 1 ? origin : null));
    const findMajorCities = mock(async (country: string, minimum: number) =>
      [major, { ...major, geonameId: 3, longitude: 3 }].filter(
        (city) => city.countryCode === country && city.population >= minimum,
      ),
    );
    const nearbyCity = createNearbyCity({ findCity, findMajorCities });
    const request = new Request('https://example.com', {
      headers: { 'X-City-ID': '1' },
    });

    expect(findCity).not.toHaveBeenCalled();
    expect(findMajorCities).not.toHaveBeenCalled();

    const result = await nearbyCity(request.headers.get('X-City-ID'));

    expect(findCity.mock.calls).toEqual([[1]]);
    expect(findMajorCities.mock.calls).toEqual([['GE', 100_000]]);
    expect(result).toEqual({
      geonameId: 2,
      name: 'Major',
      countryCode: 'GE',
      distanceKm: 111.2,
    });
  });

  test('skips candidates if the origin qualifies', async () => {
    const findMajorCities = mock(async () => []);
    const nearbyCity = createNearbyCity({
      findCity: async () => origin,
      findMajorCities,
      minPopulation: 500,
    });

    expect(await nearbyCity(1)).toEqual({
      geonameId: 1,
      name: 'Origin',
      countryCode: 'GE',
      distanceKm: 0,
    });
    expect(findMajorCities).not.toHaveBeenCalled();
  });

  test('filters ineligible cities returned by the adapter', async () => {
    const findMajorCities = mock(async () => [
      { ...major, geonameId: 3, population: 149_999 },
      { ...major, geonameId: 4, countryCode: 'TR', population: 150_000 },
    ]);
    const lookup = createNearbyCity({
      findCity: async () => origin,
      findMajorCities,
      minPopulation: 150_000,
    });

    expect(await lookup('1')).toBeNull();
    expect(findMajorCities).toHaveBeenCalledWith('GE', 150_000);
  });

  test('avoids unnecessary reads for invalid and unknown IDs', async () => {
    const findCity = mock(async () => null);
    const findMajorCities = mock(async () => []);
    const nearbyCity = createNearbyCity({ findCity, findMajorCities });

    for (const id of [
      null,
      undefined,
      '',
      ' ',
      '01',
      '1 ',
      '1, 2',
      '1.0',
      '1e0',
      '+1',
      '0x1',
      '192.0.2.1',
      'GE',
      0,
      -1,
      1.1,
      Number.NaN,
      Infinity,
      Number.MAX_SAFE_INTEGER + 1,
      '9007199254740993',
    ]) {
      expect(await nearbyCity(id)).toBeNull();
    }

    expect(findCity).not.toHaveBeenCalled();
    expect(await nearbyCity(999)).toBeNull();
    expect(findCity).toHaveBeenCalledTimes(1);
    expect(findMajorCities).not.toHaveBeenCalled();
  });

  test('breaks distance ties by ID regardless of database row order', async () => {
    const other = { ...major, longitude: -1, geonameId: 3 };

    for (const cities of [
      [other, major],
      [major, other],
    ]) {
      const lookup = createNearbyCity({
        findCity: async () => origin,
        findMajorCities: async () => cities,
      });

      expect((await lookup(1))?.geonameId).toBe(2);
    }
  });

  test('uses great-circle distance across the antimeridian', async () => {
    const lookup = createNearbyCity({
      findCity: async () => ({ ...origin, longitude: 179.9 }),
      findMajorCities: async () => [
        { ...major, longitude: -179.9 },
        { ...major, longitude: 179, geonameId: 3 },
      ],
    });

    expect((await lookup(1))?.distanceKm).toBe(22.24);
  });

  test('rejects invalid database rows and mismatched origin IDs', async () => {
    for (const changes of [
      { geonameId: 0 },
      { geonameId: 1.5 },
      { geonameId: 2 },
      { name: '  ' },
      { countryCode: 'geo' },
      { latitude: -91 },
      { longitude: 181 },
      { longitude: Number.NaN },
      { population: -1 },
    ]) {
      const lookup = createNearbyCity({
        findCity: async () => ({ ...origin, ...changes }),
        findMajorCities: async () => [],
      });

      await expect(lookup(1)).rejects.toThrow(TypeError);
    }

    const invalid = createNearbyCity({
      findCity: async () => origin,
      findMajorCities: async () => [{ ...major, latitude: Infinity }],
    });

    await expect(invalid(1)).rejects.toThrow(TypeError);
  });

  test('rejects invalid configuration without touching the database', () => {
    const adapter = {
      findCity: async () => null,
      findMajorCities: async () => [],
    };

    for (const options of [
      { minPopulation: -1 },
      { cacheSize: 0.5 },
      { cacheTtlMs: -1 },
      { cacheSize: Infinity },
      { cacheTtlMs: Number.NaN },
    ]) {
      expect(() => createNearbyCity({ ...adapter, ...options })).toThrow(RangeError);
    }
  });
});
