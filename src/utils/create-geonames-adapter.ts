import type { CityAdapter, GeoNamesDatabase } from '#types/adapter.ts';

const createGeoNamesAdapter = (database: GeoNamesDatabase): CityAdapter => {
  if (typeof database?.query !== 'function') {
    throw new TypeError('Expected a PostgreSQL client with a query method');
  }

  const select = `
    SELECT
      geonameid AS "geonameId", name, country AS "countryCode",
      latitude::float8, longitude::float8, population::float8
    FROM geoname
    WHERE fclass = 'P'
  `;

  return {
    async findCity(id) {
      const { rows } = await database.query(`${select} AND geonameid = $1::bigint`, [
        id,
      ]);

      return rows[0];
    },

    async findMajorCities(countryCode, minPopulation) {
      const { rows } = await database.query(
        `${select} AND country = $1 AND population >= $2::bigint`,
        [countryCode, minPopulation],
      );

      return rows;
    },
  };
};

export { createGeoNamesAdapter };
