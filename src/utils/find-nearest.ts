import type { City, NearbyCity } from '../data/types/city.ts';
import { distanceKm } from './distance-km.ts';

const findNearest = (origin: City, candidates: City[]): NearbyCity | null => {
  let nearest: City | undefined;
  let distance = Infinity;

  for (const city of candidates) {
    if (city.geonameId === origin.geonameId) {
      nearest = city;
      distance = 0;

      break;
    }

    const km = distanceKm(origin, city);

    if (
      !nearest ||
      km < distance ||
      (km === distance && city.geonameId < nearest.geonameId)
    ) {
      nearest = city;
      distance = km;
    }
  }

  if (!nearest) {
    return null;
  }

  const { geonameId, name, countryCode } = nearest;

  return {
    geonameId,
    name,
    countryCode,
    distanceKm: Math.round(distance * 100) / 100,
  };
};

export { findNearest };
