import { env } from 'node:process';

import { createNearbyCityServer } from '@archoleat/nearby-city/http';

const { DATABASE_URL, MIN_AREA_KM2, PORT } = env;

const server = await createNearbyCityServer({
  databaseUrl: DATABASE_URL,
  minAreaKm2: Number(MIN_AREA_KM2),
});

server.listen(Number(PORT), '127.0.0.1');
