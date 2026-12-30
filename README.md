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
- [Usage](#usage)
- [Contributing](#contributing)
- [License](#license)

Find the nearest major city in a visitor's country by IP address.

## Installation

```shell
bun i @archoleat/nearby-city
```

## Runtime

Node.js 26+ and PostgreSQL with PostGIS. Supply IP ranges in `networks`
and city centers and areas in `cities`. The default minimum area is 30 km².

## Usage

### Database

Set `DATABASE_URL` and apply the [schema](https://github.com/archoleat/nearby-city/blob/main/sql/schema.sql)
to an empty database.

```shell
export DATABASE_URL='postgres://user:password@localhost:5432/nearby'

psql "$DATABASE_URL" -v ON_ERROR_STOP=1 \
  -f node_modules/@archoleat/nearby-city/sql/schema.sql
```

For the demo, download [locations.sql](https://github.com/archoleat/nearby-city/blob/main/specs/fixtures/locations.sql)
and run `psql "$DATABASE_URL" -f locations.sql`. Supply real data in production.

Choose one lookup method. Pass the IP to [Node.js](#nodejs) or use the
[HTTP server](#http-server) with [NGINX](#nginx).

### Node.js

Only accept requests from your proxy. In the NGINX `location` block, set
the visitor's IP.

```nginx
proxy_set_header X-Real-IP $remote_addr;
```

Create one client and call `client.close()` on shutdown.

```js
import { createNearbyCity } from '@archoleat/nearby-city';

const client = await createNearbyCity({ databaseUrl: process.env.DATABASE_URL });
```

Pass one IPv4 or IPv6 address from a Web `Request` to `resolve()`.

```js
const ip = request.headers.get('X-Real-IP');
const result = ip ? await client.resolve(ip) : null;

const nearestBigCity = result?.nearestBigCity?.name ?? null;
```

### HTTP server

For the NGINX lookup below, save this as `server.mjs` and run `node server.mjs`.

```js
import { createNearbyCityServer } from '@archoleat/nearby-city/http';

const server = await createNearbyCityServer({
  databaseUrl: process.env.DATABASE_URL,
});

server.listen(8090, '127.0.0.1');
```

```shell
curl 'http://127.0.0.1:8090/v1/resolve?ip=192.0.2.1'
```

For the demo IP, `city.name` is `Kobuleti` and `nearestBigCity.name` is `Batumi`.

### NGINX

Enable [auth_request](https://nginx.org/en/docs/http/ngx_http_auth_request_module.html).
NGINX sends the visitor's IP to port 8090 and forwards the result to
your app on port 3000.

```nginx
server {
  location = /_nearby_lookup {
    internal;

    proxy_method GET;
    proxy_pass_request_body off;
    proxy_pass_request_headers off;
    proxy_set_header Content-Length "";

    proxy_pass http://127.0.0.1:8090/internal/headers?ip=$remote_addr;
  }

  location / {
    auth_request /_nearby_lookup;

    auth_request_set $country_code $upstream_http_x_country_code;
    auth_request_set $city $upstream_http_x_city;
    auth_request_set $nearest_city $upstream_http_x_nearest_big_city;

    proxy_set_header X-Country-Code $country_code;
    proxy_set_header X-City $city;
    proxy_set_header X-Nearest-Big-City $nearest_city;

    proxy_pass http://127.0.0.1:3000;
  }
}
```

```shell
sudo nginx -t && sudo nginx -s reload
```

Keep both upstreams private. Behind a proxy, configure
[trusted proxies](https://nginx.org/en/docs/http/ngx_http_realip_module.html)
so `$remote_addr` is the visitor's IP.

The lookup is complete. Read the headers without calling `resolve()` again.

```js
const readCity = (value) => (value ? decodeURIComponent(value) : null);

const countryCode = request.headers.get('X-Country-Code');
const city = readCity(request.headers.get('X-City'));
const nearestBigCity = readCity(request.headers.get('X-Nearest-Big-City'));
```

The example sets the first three headers. Use the
[full configuration](https://github.com/archoleat/nearby-city/tree/main/examples/nginx)
for all headers and to keep serving requests if the lookup server is down.

| Header                         | Demo value        |
| ------------------------------ | ----------------- |
| `X-Country-Code`               | `GE`              |
| `X-City`                       | `Kobuleti`        |
| `X-Nearest-Big-City`           | `Batumi`          |
| `X-Country-Name`               | `Georgia`         |
| `X-Latitude`                   | `41.821`          |
| `X-Longitude`                  | `41.779`          |
| `X-Accuracy-Km`                | `50`              |
| `X-Nearest-Big-City-Latitude`  | `41.6168`         |
| `X-Nearest-Big-City-Longitude` | `41.6367`         |
| `X-Nearest-Big-City-Distance`  | About 25.59 km    |
| `X-Geo-Error`                  | Absent on success |

### HTTP error codes

Use `error.code` in JSON or `X-Geo-Error` in the full NGINX configuration.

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

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

## License

This project is licensed under the [**MIT license**](LICENSE).
