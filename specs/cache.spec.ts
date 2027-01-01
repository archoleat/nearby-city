import { describe, expect, mock, spyOn, test } from 'bun:test';

import { type City, createNearbyCity } from '#src/index.ts';

const city: City = {
  geonameId: 1,
  name: 'Origin',
  countryCode: 'GE',
  latitude: 0,
  longitude: 0,
  population: 100_000,
};

const adapter = {
  findCity: async (geonameId: number) => ({ ...city, geonameId }),
  findMajorCities: async () => [],
};

describe('lookup cache', () => {
  test('promotes hits and evicts the least recently used result', async () => {
    const findCity = mock(adapter.findCity);
    const lookup = createNearbyCity({ ...adapter, findCity, cacheSize: 2 });

    for (const id of [1, 2, '1', 3, 1, 2]) {
      await lookup(id);
    }

    expect(findCity.mock.calls).toEqual([[1], [2], [3], [2]]);
  });

  test('defaults to 1000 results per lookup instance', async () => {
    const findCity = mock(adapter.findCity);
    const lookup = createNearbyCity({ ...adapter, findCity });

    for (let id = 1; id <= 1001; id++) {
      await lookup(id);
    }

    await lookup(2);
    await lookup(1);

    expect(findCity).toHaveBeenCalledTimes(1002);
  });

  test('starts TTL after loading and does not extend it on hits', async () => {
    const clock = spyOn(performance, 'now').mockReturnValue(0);

    try {
      const findCity = mock(adapter.findCity);
      const lookup = createNearbyCity({ ...adapter, findCity, cacheTtlMs: 50 });
      const first = lookup(1);

      clock.mockReturnValue(100);

      await first;

      clock.mockReturnValue(149);

      await lookup('1');

      expect(findCity).toHaveBeenCalledTimes(1);

      clock.mockReturnValue(150);

      await lookup(1);

      expect(findCity).toHaveBeenCalledTimes(2);
    } finally {
      clock.mockRestore();
    }
  });

  test('either zero setting disables result caching', async () => {
    for (const options of [{ cacheSize: 0 }, { cacheTtlMs: 0 }]) {
      const findCity = mock(adapter.findCity);
      const lookup = createNearbyCity({ ...adapter, findCity, ...options });

      await lookup(1);
      await lookup(1);

      expect(findCity).toHaveBeenCalledTimes(2);
    }
  });

  test('shares in-flight work but never shares mutable results', async () => {
    const findCity = mock(async () => ({ ...city, population: 1 }));
    const findMajorCities = mock(async () => [{ ...city, geonameId: 2 }]);
    const lookup = createNearbyCity({ findCity, findMajorCities });
    const [first, second] = await Promise.all([lookup('1'), lookup(1)]);

    expect(first).not.toBeNull();

    if (first) {
      first.name = 'Changed';
    }

    expect(second?.name).toBe('Origin');
    expect((await lookup(1))?.name).toBe('Origin');
    expect(findCity).toHaveBeenCalledTimes(1);
    expect(findMajorCities).toHaveBeenCalledTimes(1);
  });

  test('retries after failures, missing origins and empty candidates', async () => {
    const findCity = mock(async (): Promise<City | null> => ({
      ...city,
      population: 1,
    })).mockResolvedValueOnce(null);
    const findMajorCities = mock(async () => [{ ...city, geonameId: 2 }])
      .mockRejectedValueOnce(new Error('Database unavailable'))
      .mockResolvedValueOnce([]);
    const lookup = createNearbyCity({ findCity, findMajorCities });

    expect(await lookup(1)).toBeNull();

    await expect(lookup(1)).rejects.toThrow('Database unavailable');

    expect(await lookup(1)).toBeNull();
    expect((await lookup(1))?.geonameId).toBe(2);
    expect(findCity).toHaveBeenCalledTimes(4);
  });

  test('isolates instances and limits pending entries during bursts', async () => {
    const findCity = mock(adapter.findCity);
    const first = createNearbyCity({ ...adapter, findCity, cacheSize: 1 });
    const second = createNearbyCity({ ...adapter, findCity });

    await Promise.all([first(1), first(2)]);
    await first(1);
    await first(2);
    await second(2);

    expect(findCity.mock.calls).toEqual([[1], [2], [2], [2]]);
  });
});
