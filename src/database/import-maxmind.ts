import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { TransactionSql } from 'postgres';

const importMaxMind = async (tx: TransactionSql, folder: string) => {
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
      createReadStream(join(folder, 'GeoLite2-City-Blocks-IPv' + version + '.csv')),

      await tx`COPY blocks FROM STDIN CSV HEADER`.writable(),
    );
  }

  const [coverage] = await tx`
    SELECT bool_or(family(network)=4)
    AND bool_or(family(network)=6) AS both
    FROM blocks
  `;

  if (!coverage?.both) {
    throw new Error('Expected IPv4 and IPv6 blocks');
  }

  await tx`
    INSERT INTO incoming
    SELECT network,code,country,city,lat,lon,radius
    FROM blocks LEFT JOIN locations USING(id)
  `;
};

export { importMaxMind };
