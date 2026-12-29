# Archoleat Nearby City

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

- [Usage](#usage)
- [Database](#database)
- [Lookup cache](#lookup-cache)
- [NGINX](#nginx)
- [HTTP contract](#http-contract)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

Resolve IPv4 and IPv6 addresses to the nearest major city in the same
country using Node.js and PostGIS. Supply your own network and city data.

## Usage

Use Node.js 26 or later and a populated PostgreSQL database with PostGIS.

```shell
bun add @archoleat/nearby-city
```

Create one client per application and reuse it across requests. This
example runs a single lookup and releases the pool on exit.

```js
import { createNearbyCity } from '@archoleat/nearby-city';

const nearbyCity = await createNearbyCity({
  databaseUrl: process.env.DATABASE_URL,
});

try {
  const result = await nearbyCity.resolve('8.8.8.8');

  if (result.success) {
    console.log(result.nearestBigCity);
  } else {
    console.error(result.error.code, result.error.message);
  }
} finally {
  await nearbyCity.close();
}
```

The exported TypeScript type `Result` narrows on `success`. A successful
lookup includes `country` and `nearestBigCity` with distance in kilometers.
The estimated `city` may be null. Failed lookups preserve available location
data and return `error.code`, `error.message` and `error.retryable`.
Invalid configuration and calls after `close()` throw.

### HTTP server

To serve requests over HTTP, use the optional server entry point.

```js
import { createNearbyCityServer } from '@archoleat/nearby-city/http';

const server = await createNearbyCityServer({
  cacheTtlMs: 30000,
  databaseUrl: process.env.DATABASE_URL,
  minAreaKm2: 30,
});

server.listen(8090, '127.0.0.1');
```

Call `server.close()` on shutdown to release the cache and database pool.
Each server owns its connections. Importing the module starts no listener.

## Database

Prepare your own PostgreSQL database with PostGIS. The package reads two
tables or compatible views. Use [schema.sql](https://github.com/archoleat/nearby-city/blob/main/sql/schema.sql)
as a reference for columns, constraints and indexes. Your application
manages data loading and updates. The package never downloads datasets
or runs migrations.

- `networks` maps IPv4 and IPv6 ranges to estimated locations. The most
  specific network wins. Supply WGS84 coordinates and accuracy in km.

- `cities` provides names, centers and areas in km². Match both datasets
  using uppercase two-letter country codes. PostGIS ranks city centers
  by spherical distance within the country, without a radius limit.

The minimum area is inclusive. Set `minAreaKm2` to change the default of 30.

## Lookup cache

Each client or server caches up to 4,096 successful lookups by IP address.
Set `cacheTtlMs` to change the default lifetime of
30,000 ms. Use `0` to disable caching and the dedicated LISTEN connection.
Request IDs are generated per request. Errors are never cached.

To invalidate cached results after updating either table, execute
`NOTIFY nearby_city_import` in the same transaction as the update.
PostgreSQL delivers the notification on commit. Without a notification,
cached results may remain visible until expiry.

## NGINX

NGINX is optional. The Node.js package excludes the configuration files.
Download both files from the
[NGINX examples](https://github.com/archoleat/nearby-city/tree/main/examples/nginx)
directory.

Use an NGINX build with the HTTP auth request module. Copy both files
from `examples/nginx/` to `/etc/nginx/nearby-city/`. Add the includes
below, then run `nginx -t` before reloading NGINX.

```nginx
server {
  include /etc/nginx/nearby-city/nearby-city.conf;
  location / {
    include /etc/nginx/nearby-city/headers.conf;
    proxy_pass http://app;
  }
}
```

Configure trusted proxies so remote_addr is the visitor IP. Keep both
upstreams private. The snippets replace incoming location headers and
continue without location on lookup connection failure. Apply only to
routes that need personalization. Avoid shared caching of personalized pages.
Decode percent-encoded text with decodeURIComponent.

The application receives the following headers.

- `X-Country-Code`, `X-Country-Name` and `X-City` identify the IP location.

- `X-Latitude`, `X-Longitude` and `X-Accuracy-Km` describe the estimate.

- `X-Nearest-Big-City` is the selected name.

- `X-Nearest-Big-City-Latitude` and `X-Nearest-Big-City-Longitude`
  give the selected city's center.

- `X-Nearest-Big-City-Distance` is the distance in kilometers.

- `X-Geo-Error` contains a lookup error code when available.

## HTTP contract

GET /ready returns 204 when both datasets are available and 503 otherwise.
GET /v1/resolve?ip= returns country, city and nearestBigCity.
Failures use [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457)
application/problem+json with a unique instance matching X-Request-Id.
Use error.code or the reason in error.details (Google RPC ErrorInfo)
for program logic. English text may change. A failed nearest-city search
preserves available country and city data with success=false.
Only retry 503 responses, respecting Retry-After and bounded backoff.

| HTTP | Reason | Meaning |
| ---- | ------ | ------- |
| 400  | <a id="missing-ip"></a>MISSING_IP                       | Missing IP address      |
| 400  | <a id="duplicate-ip"></a>DUPLICATE_IP                   | Ambiguous IP address    |
| 400  | <a id="invalid-ip"></a>INVALID_IP                       | Invalid IP address      |
| 400  | <a id="private-ip"></a>PRIVATE_IP                       | Local IP address        |
| 400  | <a id="unsupported-ip"></a>UNSUPPORTED_IP               | Unsupported IP address  |
| 405  | <a id="method-not-allowed"></a>METHOD_NOT_ALLOWED       | Method not allowed      |
| 404  | <a id="route-not-found"></a>ROUTE_NOT_FOUND             | Route not found         |
| 404  | <a id="geolocation-failed"></a>GEOLOCATION_FAILED       | Network not found       |
| 404  | <a id="country-not-found"></a>COUNTRY_NOT_FOUND         | Country unknown         |
| 404  | <a id="country-not-supported"></a>COUNTRY_NOT_SUPPORTED | Country not supported   |
| 404  | <a id="coordinates-not-found"></a>COORDINATES_NOT_FOUND | Coordinates unavailable |
| 404  | <a id="no-nearby-big-city"></a>NO_NEARBY_BIG_CITY       | No qualifying city      |
| 503  | <a id="lookup-timeout"></a>LOOKUP_TIMEOUT               | Lookup timed out        |
| 503  | <a id="database-unavailable"></a>DATABASE_UNAVAILABLE   | Database unavailable    |
| 500  | <a id="internal-error"></a>INTERNAL_ERROR               | Internal error          |

## Development

Use Bun 1.4.5 for installs and scripts, Node.js 26 for the package,
PostgreSQL 17 with PostGIS, and NGINX on PATH.
Run `bun run init` to install dependencies and enable the Husky hooks.
Run `bun run check` and `bun run lint:editorconfig` before submitting changes.
Use Conventional Commits for commits and pull request titles.

Run `bun test` for unit specs. For integration specs, run `bun run build`
first and set `TEST_DATABASE_URL` to an **empty, disposable** PostGIS database
before running `bun test`. The suite creates tables, inserts synthetic data,
and uses loopback ports 18090–18094. Discard the database after each run.

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

## License

This project is licensed under the [**MIT license**](LICENSE).
