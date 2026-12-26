import type { ServerResponse } from 'node:http';

import type { LookupResult } from '#types/lookup-result.ts';

const sendHeaders = (res: ServerResponse, { code, row }: LookupResult) => {
  const headers = {
    'X-Country-Code': row?.country_code,
    'X-Country-Name': row?.country_name,
    'X-City': row?.city,
    'X-Latitude': row?.latitude,
    'X-Longitude': row?.longitude,
    'X-Accuracy-Km': row?.accuracy_km,
    'X-Nearest-Big-City': row?.name,
    'X-Nearest-Big-City-Latitude': row?.lat,
    'X-Nearest-Big-City-Longitude': row?.lon,
    'X-Nearest-Big-City-Distance': row?.km,
    'X-Geo-Error': code,
  };

  for (const [key, value] of Object.entries(headers)) {
    if (value != null) {
      res.setHeader(key, encodeURIComponent(String(value)));
    }
  }

  res.writeHead(204).end();
};

export { sendHeaders };
