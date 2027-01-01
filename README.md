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

Find the nearest major city in the same country using the `X-City-ID`
header and your GeoNames database.

## Installation

```shell
bun i @archoleat/nearby-city pg
```

## Usage

### Database

Use a PostgreSQL database with the [GeoNames `geoname` table](https://forum.geonames.org/gforum/posts/list/67.page).
The adapter reads `geonameid`, `name`, `country`, `latitude`, `longitude`
and `population` for populated places (`fclass = 'P'`).

Set `DATABASE_URL` or reuse your existing `pg` pool or client.
Create the lookup once so requests share the cache.

```js
import { createNearbyCity } from '@archoleat/nearby-city';
import { Pool } from 'pg';

const database = new Pool({ connectionString: process.env.DATABASE_URL });
const nearbyCity = createNearbyCity({ database });
```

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
const city = await nearbyCity(request.headers.get('X-City-ID'));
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

The first lookup fetches the origin by ID. Only smaller towns need a
second query for major cities in the same country.

| Input | Result |
| ----- | ------ |
| Known ID | Nearest qualifying city in the same country |
| Origin meets the minimum | The origin itself, 0 km away |
| Missing, invalid or unknown ID | `null` |
| No qualifying city in the country | `null` |

### Options

Pass these options alongside `database`.

| Option | Default | Meaning |
| ------ | ------- | ------- |
| `minPopulation` | `100000` | Minimum population for a major city |
| `cacheSize` | `1000` | Maximum results per lookup instance |
| `cacheTtlMs` | `300000` | Lifetime in milliseconds from a successful lookup |

Cache hits skip both queries. The least recently used result is evicted
first. Hits do not extend the TTL. Set either cache option to `0` to
disable caching. Missing results and errors are never cached.

For a different schema, pass a `CityAdapter` with `findCity` and
`findMajorCities` instead of `database`.

Upgrading from v1? Replace `client.resolve(ip)` with `await nearbyCity(cityId)`.
The HTTP server and IP lookup have been removed.

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

## License

This project is licensed under the [**MIT license**](LICENSE).
