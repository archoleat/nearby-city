import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { join } from 'node:path';
import { connect } from './db.ts';

const db = connect(0);
const folder = process.argv[2];
if (!folder) throw new Error('Specify a data directory');
try {
  await db.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(731645)`;
    await tx.file('sql/schema.sql');
    if (folder === 'data' && process.argv[3] === 'demo') {
      const [existing] = await tx`SELECT EXISTS(SELECT FROM networks) AS loaded`;
      if (existing.loaded) return;
    }
    await tx`
      CREATE TEMP TABLE incoming (LIKE networks INCLUDING ALL)
      ON COMMIT DROP
    `;
    await tx`
      CREATE TEMP TABLE candidates (LIKE cities INCLUDING ALL)
      ON COMMIT DROP
    `;
    await pipeline(
      createReadStream(join(folder, 'cities.csv')),
      await tx`
        COPY candidates(country_code,name,latitude,longitude,area_km2)
        FROM STDIN CSV HEADER
      `.writable(),
    );
    if (process.argv.includes('--maxmind')) {
      await tx`
        CREATE TEMP TABLE locations (
          id bigint primary key, locale text, continent text,
          continent_name text, code text, country text, s1 text,
          s1name text, s2 text, s2name text, city text, metro text,
          tz text, eu text
        ) ON COMMIT DROP
      `;
      await tx`
        CREATE TEMP TABLE blocks (
          network cidr, id bigint, registered bigint, represented bigint,
          proxy text, satellite text, postal text, lat float8, lon float8,
          radius integer, anycast text
        ) ON COMMIT DROP
      `;
      await pipeline(
        createReadStream(join(folder, 'GeoLite2-City-Locations-en.csv')),
        await tx`COPY locations FROM STDIN CSV HEADER`.writable(),
      );
      for (const version of [4, 6]) {
        await pipeline(
          createReadStream(
            join(folder, 'GeoLite2-City-Blocks-IPv' + version + '.csv'),
          ),
          await tx`COPY blocks FROM STDIN CSV HEADER`.writable(),
        );
      }
      const [coverage] = await tx`
        SELECT bool_or(family(network)=4)
        AND bool_or(family(network)=6) AS both
        FROM blocks
      `;
      if (!coverage.both) throw new Error('Expected IPv4 and IPv6 blocks');
      await tx`
        INSERT INTO incoming
        SELECT network,code,country,city,lat,lon,radius
        FROM blocks LEFT JOIN locations USING(id)
      `;
    } else {
      await pipeline(
        createReadStream(join(folder, 'networks.csv')),
        await tx`COPY incoming FROM STDIN CSV HEADER`.writable(),
      );
    }
    const [check] = await tx`
      SELECT EXISTS(
        SELECT FROM incoming
        WHERE country_code IS NOT NULL
        AND latitude IS NOT NULL AND longitude IS NOT NULL)
      AND EXISTS(SELECT FROM candidates) AS valid
    `;
    if (!check.valid) throw new Error('Empty or unusable dataset');
    await tx`DELETE FROM networks`;
    await tx`DELETE FROM cities`;
    await tx`INSERT INTO networks SELECT * FROM incoming`;
    await tx`
      INSERT INTO cities(country_code,name,latitude,longitude,area_km2)
      SELECT country_code,name,latitude,longitude,area_km2 FROM candidates
    `;
  });
} finally {
  await db.end();
}
