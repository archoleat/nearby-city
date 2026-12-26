# Archoleat Nearby City

[![Specs](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/spec.yaml?label=Specs)](https://github.com/archoleat/nearby-city/actions/workflows/spec.yaml)
[![Commitlint](https://img.shields.io/github/actions/workflow/status/archoleat/nearby-city/commitlint.yaml?label=Commitlint)](https://github.com/archoleat/nearby-city/actions/workflows/commitlint.yaml)

## Table of Contents

- [Try it locally](#try-it-locally)
- [Node.js package](#nodejs-package)
- [Data](#data)
- [NGINX](#nginx)
- [HTTP contract](#http-contract)
- [Development](#development)
- [Contributing](#contributing)
- [License](#license)

Resolve IPv4 and IPv6 addresses to the nearest major city in the same
country. PostgreSQL and PostGIS handle the lookup. Run the Node.js
service directly or use NGINX to forward location headers to your app.

## Try it locally

```shell
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"

docker compose up --wait --build

curl 'http://127.0.0.1:8090/v1/resolve?ip=192.0.2.1'
```

The demo uses reserved IP ranges and illustrative city areas. The example
resolves to Kobuleti, Georgia. Batumi is the closest qualifying city, about
25.6 km away. Real IPs need a network dataset.

PostgreSQL selects the most specific IPv4 or IPv6 network. PostGIS ranks
city centers by spherical distance with no radius cap. The minimum area
is inclusive. Set `MIN_AREA_KM2` (default 30) per deployment. Use consistent
city boundaries when preparing areas. IP coordinates are estimates.

### Lookup cache

Each API process keeps up to 4,096 successful lookups in memory, keyed by
IP address. Both endpoints share the cache. Set `CACHE_TTL_MS` to change
the 30,000 ms lifetime or use `0` to disable caching. Request IDs are
generated per request. Errors are never cached.

The importer sends a PostgreSQL notification on commit. Each API process
uses one dedicated LISTEN connection and clears its cache when notified.
Direct SQL edits can remain invisible until expiry. Disable caching if
you require immediate consistency or cannot retain IPs in memory.

## Node.js package

`@archoleat/nearby-city` is private and unpublished. From a local checkout,
build the ES module and TypeScript declarations with Node.js 26 and Bun.

```shell
bun run init
bun run build
```

With a populated PostGIS database and `DATABASE_URL` set, run this example
from the project root in an ES module.

```js
import { createNearbyCityServer } from '@archoleat/nearby-city';

const server = await createNearbyCityServer({
  databaseUrl: process.env.DATABASE_URL,
  minAreaKm2: 30,
  cacheTtlMs: 30000,
});

server.listen(8090, '127.0.0.1');
```

Call `server.close()` on shutdown to release the cache and database pool.
Each server owns its connections. Importing the module starts no listener.
Use the importer from this repository to load data before serving requests.

## Data

Mount a complete snapshot in `private/` and set `DATA_DIR=private` in
`.env`. Keep the same random alphanumeric `POSTGRES_PASSWORD` for the
lifetime of the database volume. Use the CSV columns and order in
[data](data), including a header, UTF-8 names, uppercase two-letter
country codes, WGS84 coordinates, areas in km² and accuracy radii in km.

For [GeoLite2 City CSV](https://dev.maxmind.com/geoip/docs/databases/city-and-country/)
set `IMPORT_MODE=--maxmind`. Place the English Locations file and both
Blocks files alongside your cities.csv instead of networks.csv.
Supply your own licensed data. Keep credentials and exports private.

Run `docker compose run --rm import` after replacing the snapshot.
The importer stages and validates rows before replacing both tables
in one transaction. A failed import rolls back. Allow disk space for
the old snapshot, staging tables, indexes and transaction logs.

### Scheduled GeoLite2 refresh

With the database running, schedule the following on the Docker host.
Use a mode 0600 netrc file for download.maxmind.com with the MaxMind
account ID as login and license key as password. Cron needs curl, unzip
and Docker Compose on PATH. The task stages private/cities.csv with the
download and discards temporary files after import.

```cron
17 3 * * * MAXMIND_NETRC=/etc/nearby.netrc /opt/nearby-city/update-geolite.sh
```

Use the same update command to initialize a fresh database after
`docker compose up -d db --build && docker compose build import`.
Start the API with `docker compose up -d --no-deps --build api`.
Do not run the demo importer on this database.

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

Use Bun 1.4.5 for installs and scripts, Node.js 26 for the service,
PostgreSQL 17 with PostGIS, and NGINX on PATH.
Run `bun run init` to install dependencies and enable the Husky hooks.
Run `bun run check` and `bun run lint:editorconfig` before submitting changes.
Use Conventional Commits for commits and pull request titles.

Run `bun test` for local specs. Integration specs require explicit opt-in.
Point `DATABASE_URL` at a **disposable**
database and run `ALLOW_TEST_IMPORT=yes bun run test`. This replaces
the service tables. The integration suite uses loopback ports 18090–18094.

## Contributing

Please read [**CONTRIBUTING**](https://github.com/archoleat/.github/blob/main/CONTRIBUTING.md)
to start contributing.

## License

This project is licensed under the [**MIT license**](LICENSE).
