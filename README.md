# Nearby City

[![NPM Version](https://img.shields.io/npm/v/%40archoleat%2Fnearby-city)](https://www.npmjs.com/package/@archoleat/nearby-city)
[![NPM Downloads](https://img.shields.io/npm/dm/%40archoleat%2Fnearby-city)](https://www.npmjs.com/package/@archoleat/nearby-city)
[![Specs](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/spec.yaml?branch=main&label=Specs)](https://github.com/archoleat/nearby-city/actions/workflows/spec.yaml)
[![Commitlint](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/commitlint.yaml?branch=main&label=Commitlint)](https://github.com/archoleat/nearby-city/actions/workflows/commitlint.yaml)
[![Editorconfig](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/editorconfig.yaml?branch=main&label=Editorconfig)](https://github.com/archoleat/nearby-city/actions/workflows/editorconfig.yaml)
[![ESLint](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/eslint.yaml?branch=main&label=ESLint)](https://github.com/archoleat/nearby-city/actions/workflows/eslint.yaml)
[![Prettier](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/prettier.yaml?branch=main&label=Prettier)](https://github.com/archoleat/nearby-city/actions/workflows/prettier.yaml)
[![Remark](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/remark.yaml?branch=main&label=Remark)](https://github.com/archoleat/nearby-city/actions/workflows/remark.yaml)
![AI](https://img.shields.io/badge/AI-red)

## Table of Contents

- [Installation](#installation)
- [Usage](#usage)
- [Contributing](#contributing)
- [License](#license)

Find the nearest major city in the same country using a GeoNames ID
and your own cities table.

## Installation

```shell
bun i @archoleat/nearby-city
```

## Usage

### Database

Load your cities once at startup. Include small towns as lookup origins.
This example uses an existing SQL client and a PostgreSQL table.

```js
import { createNearbyCity } from '@archoleat/nearby-city';

const cities = await sql`
  SELECT geoname_id::int AS "geonameId", name, country_code AS "countryCode",
         latitude::float8, longitude::float8, population::int AS population
  FROM cities
`;

const nearbyCity = createNearbyCity(cities);
```

Each row needs a unique [GeoNames](https://www.geonames.org/) ID, a name,
a two-letter uppercase country code, numeric coordinates and population.

Reuse the lookup across requests. It caches results in memory by known ID.
Call `createNearbyCity` again with fresh rows when your data changes.

### NGINX

With [GeoIP2](https://github.com/leev/ngx_http_geoip2_module) enabled,
add this to `http` and adjust the path to your GeoLite2 City database.

```nginx
geoip2 /etc/nginx/GeoLite2-City.mmdb {
  $geoip2_city_id city geoname_id;
}
```

In the `location` block that proxies requests to your app, set the header.

```nginx
proxy_set_header X-City-ID $geoip2_city_id;
```

```shell
sudo nginx -t && sudo nginx -s reload
```

Only accept requests from NGINX. Behind a CDN or load balancer, configure
[trusted proxies](https://nginx.org/en/docs/http/ngx_http_realip_module.html).

### Lookup

Pass the header directly from a Web `Request`.

```js
const city = nearbyCity(request.headers.get('X-City-ID'));
```

For example, `613762` (Kobuleti) can return Batumi.

```json
{
  "geonameId": 615532,
  "name": "Batumi",
  "countryCode": "GE",
  "distanceKm": 24.62
}
```

The nearest city must have at least 100,000 residents by default.
Use `createNearbyCity(cities, 50000)` to change the minimum.

| Input | Result |
| ----- | ------ |
| Known ID | Nearest qualifying city in the same country |
| Origin meets the minimum | The origin itself, 0 km away |
| Missing, invalid or unknown ID | `null` |
| No qualifying city in the country | `null` |

Upgrading from v1? Replace `client.resolve(ip)` with `nearbyCity(cityId)`.
The HTTP server and IP lookup have been removed.

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

## License

This project is licensed under the [**MIT license**](LICENSE).
