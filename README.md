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
- [Runtime](#runtime)
- [Database](#database)
- [Usage](#usage)
- [NGINX](#nginx)
- [Reference](#reference)
- [Contributing](#contributing)
- [License](#license)

Find the nearest major city in a visitor's country by IP address.
NGINX can pass the result to your app in request headers.

## Installation

```shell
bun i @archoleat/nearby-city
```

## Runtime

Use Node.js 26 or later and PostgreSQL with PostGIS. You supply two tables
or compatible views. Nearby City reads them without downloading data or
running migrations.

- `networks` maps IPv4 and IPv6 ranges to estimated locations.
- `cities` lists city centers and areas in km².

## Database

Set `DATABASE_URL` to your PostgreSQL connection string. If both tables
already contain data, [start the server](#usage) and try an IP from
your data.

For a local demo, create an empty database named `nearby`. Replace the
credentials below and run the bundled schema from your project directory.

```shell
export DATABASE_URL='postgres://user:password@localhost:5432/nearby'
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f node_modules/@archoleat/nearby-city/sql/schema.sql
```

The [schema](https://github.com/archoleat/nearby-city/blob/main/sql/schema.sql)
requires permission to enable PostGIS if it is not already enabled.

### Add sample data

Run this once in your demo database. The IP range and areas are for testing.

```shell
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO networks (network, country_code, city, latitude, longitude)
VALUES ('192.0.2.0/24', 'GE', 'Kobuleti', 41.821, 41.779);

INSERT INTO cities (country_code, name, latitude, longitude, area_km2)
VALUES ('GE', 'Kobuleti', 41.821, 41.779, 10),
       ('GE', 'Batumi', 41.6168, 41.6367, 65);
SQL
```

## Usage

Save this as `server.mjs` and run `node server.mjs` in the same shell.

```js
import { createNearbyCityServer } from '@archoleat/nearby-city/http';

const server = await createNearbyCityServer({
  databaseUrl: process.env.DATABASE_URL,
});

server.listen(8090, '127.0.0.1');
```

In another terminal, check the result.

```shell
curl 'http://127.0.0.1:8090/v1/resolve?ip=192.0.2.1'
```

Expect `city.name` to be `Kobuleti` and `nearestBigCity.name` to be
`Batumi`. The default minimum area is 30 km², so only Batumi qualifies.
If you get `LOOKUP_TIMEOUT`, wait one second and try again.

## NGINX

NGINX sends the visitor's IP to Nearby City on port 8090 and forwards
the result to your app. Load your own data for real visitors. Localhost
requests return `PRIVATE_IP`. Preview the headers for the demo IP with curl.

```shell
curl -i 'http://127.0.0.1:8090/internal/headers?ip=192.0.2.1'
```

### Configure the proxy

Use NGINX with the [auth request module](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html).
Copy [nearby-city.conf](https://github.com/archoleat/nearby-city/blob/main/examples/nginx/nearby-city.conf)
and [headers.conf](https://github.com/archoleat/nearby-city/blob/main/examples/nginx/headers.conf)
to `/etc/nginx/nearby-city/`. Add both includes to your existing
configuration. This example assumes your app listens on port 3000.

```nginx
server {
  include /etc/nginx/nearby-city/nearby-city.conf;

  location / {
    include /etc/nginx/nearby-city/headers.conf;
    proxy_pass http://127.0.0.1:3000;
  }
}
```

```shell
sudo nginx -t && sudo nginx -s reload
```

If NGINX sits behind a proxy, [trust only that proxy](https://nginx.org/en/docs/http/ngx_http_realip_module.html)
so `$remote_addr` holds the visitor's IP. Keep both upstreams private
and avoid shared caching of personalized responses.

### Read the city in your app

Read the incoming request headers on the server. This example uses the
Web `Request` API. No second lookup is needed.

```js
const getLocation = (request) => {
  const city = request.headers.get('X-Nearest-Big-City');

  return {
    city: city ? decodeURIComponent(city) : null,
    country: request.headers.get('X-Country-Code'),
  };
};
```

For the demo IP, this returns `{ city: 'Batumi', country: 'GE' }`.
Use `X-City` for the estimated city instead. If the lookup service is
unreachable, NGINX forwards the request without location headers.

## Reference

<details>
<summary>Use Node.js directly without NGINX or an HTTP server</summary>

```js
import { createNearbyCity } from '@archoleat/nearby-city';

const client = await createNearbyCity({ databaseUrl: process.env.DATABASE_URL });

try {
  const result = await client.resolve('192.0.2.1');

  console.log(result.success ? result.nearestBigCity.name : result.error.code);
} finally {
  await client.close();
}
```

This script runs one lookup. In a long-running app, reuse one client
and close it on shutdown. For the HTTP server, call `server.close()`.
Invalid options and calls after closing the client throw.

</details>

<details>
<summary>Data, search options and caching</summary>

Use matching uppercase two-letter country codes and WGS84 coordinates.
The most specific IP range wins. PostGIS ranks city centers by spherical
distance within the country, with no distance limit.

Both entry points accept `minAreaKm2` (inclusive, default `30`) and
`cacheTtlMs` (default `30000`). Each instance caches up to 4,096 successful
lookups by IP. Set `cacheTtlMs` to `0` to disable caching and the dedicated
`LISTEN` connection.

Run `NOTIFY nearby_city_import` in the same transaction as data updates
to clear caches on commit. Otherwise cached results can persist until expiry.

</details>

<details>
<summary>NGINX request headers</summary>

Decode text values with `decodeURIComponent`. The snippets overwrite
incoming location headers. Only enable them on routes that need a lookup.

- `X-Country-Code`, `X-Country-Name`, `X-City` identify the IP location.
- `X-Latitude`, `X-Longitude`, `X-Accuracy-Km` describe the estimate.
- `X-Nearest-Big-City` gives the selected name.
- `X-Nearest-Big-City-Latitude` and `X-Nearest-Big-City-Longitude` locate it.
- `X-Nearest-Big-City-Distance` gives the distance in kilometers.
- `X-Geo-Error` gives the lookup error code when available.

</details>

<details>
<summary>HTTP responses and error codes</summary>

`GET /ready` returns 204 when both tables contain data and 503 otherwise.
`GET /v1/resolve?ip=192.0.2.1` returns the same location fields as
`client.resolve()`. Check `success` to narrow the TypeScript `Result`.
The estimated `city` can be null. Failed lookups preserve available
location data.

HTTP errors use [RFC 9457](https://www.rfc-editor.org/rfc/rfc9457).
Use `error.code` for program logic and `X-Request-Id` for tracing.
Only retry 503 responses. Respect `Retry-After` and limit retries.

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

</details>

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

<details>
<summary>Run the checks locally</summary>

Use Bun 1.4.5 for installs and scripts, Node.js 26 for the package,
PostgreSQL 17 with PostGIS, and NGINX on PATH.
Run `bun run init` to install dependencies and enable the Husky hooks.
Run `bun run check` and `bun run lint:editorconfig` before submitting changes.
Use Conventional Commits for commits and pull request titles.

Run `bun test` for unit specs. For integration specs, run `bun run build`
first and set `TEST_DATABASE_URL` to an **empty, disposable** PostGIS database
before running `bun test`. The suite creates tables, inserts synthetic data,
and uses loopback ports 18090–18094. Discard the database after each run.

</details>

## License

This project is licensed under the [**MIT license**](LICENSE).
