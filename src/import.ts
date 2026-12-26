import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

import { connect } from '#database/connect.ts';
import { importMaxMind } from '#database/import-maxmind.ts';

const db = connect(process.env.DATABASE_URL, 0);
const folder = process.argv[2];

if (!folder) {
  throw new Error('Specify a data directory');
}

try {
  await db.begin(async (tx) => {
    await tx`SELECT pg_advisory_xact_lock(731645)`;
    await tx.file('sql/schema.sql');

    if (folder === 'data' && process.argv[3] === 'demo') {
      const [existing] = await tx`SELECT EXISTS(SELECT FROM networks) AS loaded`;

      if (existing?.loaded) {
        return;
      }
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
      await importMaxMind(tx, folder);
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

    if (!check?.valid) {
      throw new Error('Empty or unusable dataset');
    }

    await tx`DELETE FROM networks`;
    await tx`DELETE FROM cities`;
    await tx`INSERT INTO networks SELECT * FROM incoming`;
    await tx`
      INSERT INTO cities(country_code,name,latitude,longitude,area_km2)
      SELECT country_code,name,latitude,longitude,area_km2 FROM candidates
    `;
    await tx`NOTIFY nearby_city_import`;
  });
} finally {
  await db.end();
}
