import { describe, expect, test } from 'bun:test';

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
  test('finds the nearest major city in the country from X-City-ID', () => {
    const nearbyCity = createNearbyCity([
      origin,
      { ...major, geonameId: 3, longitude: 3 },
      { ...major, geonameId: 4, longitude: 0.2, population: 99_999 },
      { ...major, geonameId: 5, longitude: 0.1, countryCode: 'TR' },
      major,
    ]);
    const request = new Request('https://example.com', {
      headers: { 'X-City-ID': '1' },
    });

    expect(nearbyCity(request.headers.get('X-City-ID'))).toEqual({
      geonameId: 2,
      name: 'Major',
      countryCode: 'GE',
      distanceKm: 111.2,
    });
  });

  test('returns the origin itself when it meets the population threshold', () => {
    const nearbyCity = createNearbyCity([major, origin], 500);

    expect(nearbyCity(1)).toEqual({
      geonameId: 1,
      name: 'Origin',
      countryCode: 'GE',
      distanceKm: 0,
    });
  });

  test('returns null for a missing city or an empty set of candidates', () => {
    expect(createNearbyCity([])('1')).toBeNull();
    expect(createNearbyCity([major])('1')).toBeNull();
    expect(
      createNearbyCity([origin, { ...major, countryCode: 'TR' }])(1),
    ).toBeNull();
  });

  test('rejects malformed IDs without coercing them to existing cities', () => {
    const nearbyCity = createNearbyCity([origin, major]);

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
    ]) {
      expect(nearbyCity(id)).toBeNull();
    }
  });

  test('breaks distance ties by ID regardless of database row order', () => {
    const other = { ...major, longitude: -1, geonameId: 3 };

    for (const cities of [
      [origin, other, major],
      [major, other, origin],
    ]) {
      expect(createNearbyCity(cities)(1)?.geonameId).toBe(2);
    }
  });

  test('uses great-circle distance across the antimeridian', () => {
    const nearbyCity = createNearbyCity([
      { ...origin, longitude: 179.9 },
      { ...major, longitude: -179.9 },
      { ...major, longitude: 179, geonameId: 3 },
    ]);

    expect(nearbyCity(1)?.distanceKm).toBe(22.24);
  });

  test('uses a stable snapshot and returns fresh results', () => {
    const city = { ...major };
    const nearbyCity = createNearbyCity([city]);
    const first = nearbyCity('2');

    city.name = 'Updated';

    if (first) {
      first.name = 'Changed';
    }

    expect(nearbyCity(2)?.name).toBe('Major');
    expect(createNearbyCity([city])(2)?.name).toBe('Updated');
  });

  test('isolates cached hits and misses between datasets and thresholds', () => {
    const cities = [origin, major];
    const lookup = createNearbyCity(cities);
    const stricter = createNearbyCity(cities, 200_000);
    const updated = createNearbyCity([origin, { ...major, name: 'New name' }]);

    for (const id of ['1', 1]) {
      expect(lookup(id)?.name).toBe('Major');
      expect(stricter(id)).toBeNull();
      expect(updated(id)?.name).toBe('New name');
    }
  });

  test('rejects invalid rows, duplicate IDs and invalid thresholds at setup', () => {
    for (const changes of [
      { geonameId: 0 },
      { geonameId: 1.5 },
      { name: '  ' },
      { countryCode: 'geo' },
      { latitude: -91 },
      { longitude: 181 },
      { longitude: Number.NaN },
      { population: -1 },
    ]) {
      expect(() => createNearbyCity([{ ...origin, ...changes }])).toThrow(TypeError);
    }

    expect(() => createNearbyCity([origin, origin])).toThrow(
      'Duplicate GeoNames ID',
    );
    expect(() => createNearbyCity([origin], -1)).toThrow(RangeError);
  });
});
