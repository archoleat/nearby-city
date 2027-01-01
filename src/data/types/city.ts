type City = {
  geonameId: number;
  name: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  population: number;
};

type NearbyCity = Pick<City, 'geonameId' | 'name' | 'countryCode'> & {
  distanceKm: number;
};

export type { City, NearbyCity };
