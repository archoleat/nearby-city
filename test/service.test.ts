import { connect } from '../src/db.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  copyFileSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

test('SQL, HTTP and NGINX integration', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'nearby-'));
  let stopProxy = async () => {};
  t.after(async () => {
    await stopProxy();
    rmSync(dir, { recursive: true, force: true });
  });
  const load = (...args: string[]) =>
    execFileSync(process.execPath, ['src/import.ts', ...args], { stdio: 'pipe' });
  if (process.env.ALLOW_TEST_IMPORT !== 'yes')
    throw new Error('Use a disposable DB and set ALLOW_TEST_IMPORT=yes');
  load('data');
  const start = async (
    port: number,
    min: number,
    database = process.env.DATABASE_URL,
  ) => {
    const child = spawn(process.execPath, ['src/server.ts'], {
      env: {
        ...process.env,
        CACHE_TTL_MS: '30000',
        DATABASE_URL: database,
        PORT: String(port),
        MIN_AREA_KM2: String(min),
        HOST: '127.0.0.1',
      },
      stdio: 'inherit',
    });
    t.after(() => {
      if (child.exitCode === null && !child.killed) child.kill();
    });
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) throw new Error('API exited');
      try {
        await fetch('http://127.0.0.1:' + port + '/');
        return child;
      } catch {
        await wait(30);
      }
    }
    throw new Error('API startup timeout');
  };
  const api = await start(18090, 30);
  assert.equal((await fetch('http://127.0.0.1:18090/ready')).status, 204);
  const lookup = async (ip: string, status = 200, port = 18090) => {
    const res = await fetch(
      'http://127.0.0.1:' + port + '/v1/resolve?ip=' + encodeURIComponent(ip),
    );
    assert.equal(res.status, status);
    return res.json();
  };
  const warm = await lookup('192.0.2.130');
  const db = connect(0);
  try {
    await db.begin(async (tx) => {
      await tx`LOCK TABLE cities IN ACCESS EXCLUSIVE MODE`;
      assert.deepEqual(await lookup('192.0.2.130'), warm);

      const headers = await fetch(
        'http://127.0.0.1:18090/internal/headers?ip=192.0.2.130',
      );

      assert.equal(headers.headers.get('x-nearest-big-city'), 'Tbilisi');

      const timeout = await lookup('192.0.2.1', 503);
      assert.equal(timeout.error.code, 'LOOKUP_TIMEOUT');
      assert.equal(timeout.error.retryable, true);
    });
  } finally {
    await db.end();
  }
  await start(18094, 30, 'postgres://unavailable@127.0.0.1:1/nearby');
  assert.equal((await fetch('http://127.0.0.1:18094/ready')).status, 503);
  const unavailable = await fetch('http://127.0.0.1:18094/v1/resolve?ip=192.0.2.1');
  assert.equal(unavailable.status, 503);
  assert.equal(unavailable.headers.get('Retry-After'), '1');
  assert.equal((await unavailable.json()).error.code, 'DATABASE_UNAVAILABLE');
  const result = await lookup('192.0.2.1');
  assert.equal(result.country.code, 'GE');
  assert.equal(result.city.name, 'Kobuleti');
  assert.equal(result.city.accuracyRadiusKm, 50);
  assert.equal(result.nearestBigCity.name, 'Batumi');
  assert.equal(result.nearestBigCity.latitude, 41.6168);
  assert.equal(result.nearestBigCity.longitude, 41.6367);
  assert.ok(Math.abs(result.nearestBigCity.distanceKm - 25.6) < 0.1);
  assert.equal((await lookup('192.0.2.130')).nearestBigCity.name, 'Tbilisi');
  assert.equal((await lookup('2001:db8::1')).nearestBigCity.name, 'Kutaisi');
  assert.ok((await lookup('198.51.100.4')).nearestBigCity.distanceKm > 1000);
  for (const [ip, status, code] of [
    ['224.0.0.1', 400, 'UNSUPPORTED_IP'],
    ['bad', 400, 'INVALID_IP'],
    ['10.0.0.1', 400, 'PRIVATE_IP'],
    ['::1', 400, 'PRIVATE_IP'],
    ['203.0.113.1', 404, 'GEOLOCATION_FAILED'],
    ['198.51.100.1', 404, 'COORDINATES_NOT_FOUND'],
    ['198.51.100.2', 404, 'COUNTRY_NOT_SUPPORTED'],
    ['198.51.100.3', 404, 'COUNTRY_NOT_FOUND'],
  ] as const) {
    const body = await lookup(ip, status);
    assert.equal(body.error.code, code);
    assert.equal(body.nearestBigCity, null);
  }
  await start(18091, 505);
  const partial = await lookup('192.0.2.1', 404, 18091);
  assert.equal(partial.status, 404);
  assert.equal(partial.success, false);
  assert.equal(partial.error.details[0].reason, 'NO_NEARBY_BIG_CITY');
  assert.deepEqual(partial.error.details[0].metadata, {
    countryCode: 'GE',
    minAreaKm2: '505',
  });
  assert.equal(partial.error.retryable, false);
  for (const [path, method, status, reason] of [
    ['/v1/resolve', 'GET', 400, 'MISSING_IP'],
    ['/v1/resolve?ip=a&ip=b', 'GET', 400, 'DUPLICATE_IP'],
    ['/v1/resolve', 'POST', 405, 'METHOD_NOT_ALLOWED'],
    ['/missing', 'GET', 404, 'ROUTE_NOT_FOUND'],
  ] as const) {
    const response = await fetch('http://127.0.0.1:18090' + path, { method });
    assert.equal(response.status, status);
    assert.equal(response.headers.get('content-type'), 'application/problem+json');
    const body = await response.json();
    assert.equal(body.instance, 'urn:uuid:' + response.headers.get('x-request-id'));
    assert.equal(body.error.details[0].reason, reason);
  }
  assert.equal(partial.city.name, 'Kobuleti');
  assert.equal(partial.nearestBigCity, null);
  assert.equal(partial.error.code, 'NO_NEARBY_BIG_CITY');
  assert.match(partial.error.message, /No city in/);

  const internal = await fetch(
    'http://127.0.0.1:18091/internal/headers?ip=192.0.2.1',
  );

  assert.equal(internal.status, 204);
  assert.equal(internal.headers.get('x-geo-error'), 'NO_NEARBY_BIG_CITY');
  assert.equal(internal.headers.get('x-country-code'), 'GE');
  assert.equal(internal.headers.get('x-city'), 'Kobuleti');
  assert.equal(internal.headers.get('x-nearest-big-city'), null);
  assert.equal(await internal.text(), '');

  copyFileSync('data/cities.csv', join(dir, 'cities.csv'));
  writeFileSync(join(dir, 'networks.csv'), 'header\ninvalid\n');
  assert.throws(() => load(dir));
  assert.deepEqual(await lookup('192.0.2.1'), result);
  writeFileSync(
    join(dir, 'GeoLite2-City-Locations-en.csv'),
    'header\n1,en,AS,Asia,GE,Georgia,,,,,Kobuleti,,Asia/Tbilisi,0\n',
  );
  writeFileSync(join(dir, 'GeoLite2-City-Blocks-IPv6.csv'), 'header\n');
  writeFileSync(
    join(dir, 'GeoLite2-City-Blocks-IPv4.csv'),
    'header\n192.0.2.0/24,1,1,,0,0,,41.821,41.779,50,\n',
  );
  assert.throws(() => load(dir, '--maxmind'), /Expected IPv4 and IPv6 blocks/);
  assert.equal((await lookup('2001:db8::2')).nearestBigCity.name, 'Kutaisi');

  writeFileSync(
    join(dir, 'GeoLite2-City-Blocks-IPv6.csv'),
    'header\n2001:db8::/32,1,1,,0,0,,41.821,41.779,50,\n',
  );
  load(dir, '--maxmind');
  assert.equal((await lookup('192.0.2.130')).nearestBigCity.name, 'Batumi');
  load('data', 'demo');
  assert.deepEqual(await lookup('2001:db8::2'), result);
  load('data');
  const echo = createServer((req, res) => res.end(JSON.stringify(req.headers)));
  echo.listen(18092, '127.0.0.1');
  await once(echo, 'listening');
  t.after(() => {
    echo.close();
  });
  const conf = readFileSync('nginx/nearby-city.conf', 'utf8')
    .replace(':8090/', ':18090/')
    .replace('$remote_addr', '192.0.2.1');
  writeFileSync(
    join(dir, 'nginx.conf'),
    `pid nginx.pid;
error_log stderr;
events {}
http {
client_body_temp_path body;
proxy_temp_path proxy;
fastcgi_temp_path fastcgi;
uwsgi_temp_path uwsgi;
scgi_temp_path scgi;
access_log off;
server {
listen 127.0.0.1:18093;
${conf}
location / {
include "${process.cwd()}/nginx/headers.conf";
proxy_pass http://127.0.0.1:18092;
}
}
}`,
  );
  const nginx = spawn(
    'nginx',
    ['-e', 'stderr', '-p', dir + '/', '-c', 'nginx.conf', '-g', 'daemon off;'],
    { stdio: 'inherit' },
  );
  stopProxy = async () => {
    if (nginx.exitCode === null && nginx.signalCode === null && nginx.pid) {
      const closed = once(nginx, 'exit');
      nginx.kill();
      await closed;
    }
  };
  const viaProxy = async () => {
    const response = await fetch('http://127.0.0.1:18093/path', {
      headers: { 'X-City': 'fake', 'X-Nearest-Big-City': 'spoof' },
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  for (let i = 0; i < 100; i++) {
    if (nginx.exitCode !== null) throw new Error('NGINX exited');
    try {
      await fetch('http://127.0.0.1:18093/');
      break;
    } catch {
      await wait(30);
    }
  }
  const headers = await viaProxy();
  assert.equal(headers['x-city'], 'Kobuleti');
  assert.equal(headers['x-nearest-big-city'], 'Batumi');
  assert.equal(headers['x-country-code'], 'GE');
  api.kill();
  await once(api, 'exit');
  const fallback = await viaProxy();
  assert.equal(fallback['x-city'], undefined);
  assert.equal(fallback['x-nearest-big-city'], undefined);
});
