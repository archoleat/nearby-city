import type { Match } from '#types/match.ts';

const location = (row: Match | null) => ({
  city:
    row?.city || row?.latitude != null
      ? {
          accuracyRadiusKm: row.accuracy_km,
          latitude: row.latitude,
          longitude: row.longitude,
          name: row.city,
        }
      : null,
  country: row?.country_code
    ? { code: row.country_code, name: row.country_name }
    : null,
  nearestBigCity:
    row?.name && row.km != null && row.lat != null && row.lon != null
      ? {
          distanceKm: row.km,
          latitude: row.lat,
          longitude: row.lon,
          name: row.name,
        }
      : null,
});

export { location };
