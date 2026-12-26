import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  onTestFinished,
  test as spec,
} from 'bun:test';

import { connect } from '#database/connect.ts';
import type { ErrorCode } from '#types/error-code.ts';

import { createNearbyCity } from '../src/index.ts';

describe.skipIf(!process.env.TEST_DATABASE_URL)('Nearby City', () => {
  const database = process.env.TEST_DATABASE_URL;
  const children = new Set<ReturnType<typeof spawn>>();
  const directories = new Set<string>();

  let api: ReturnType<typeof spawn>;

  afterAll(() => {
    for (const child of children) {
      if (child.exitCode === null && !child.killed) {
        child.kill();
      }
    }

    for (const dir of directories) {
      rmSync(dir, { force: true, recursive: true });
    }
  });

  const createDirectory = () => {
    const dir = mkdtempSync(join(tmpdir(), 'nearby-'));

    directories.add(dir);

    return dir;
  };

  const waitForServer = async (child: ReturnType<typeof spawn>, port: number) => {
    for (let i = 0; i < 100; i++) {
      if (child.exitCode !== null) {
        throw new Error(`Server on port ${port} exited`);
      }

      try {
        await fetch(`http://127.0.0.1:${port}/`);

        return child;
      } catch {
        await wait(30);
      }
    }

    throw new Error(`Server on port ${port} timed out`);
  };

  const start = async (port: number, min: number, databaseUrl = database) => {
    const child = spawn('node', ['specs/fixtures/server.js'], {
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl,
        MIN_AREA_KM2: String(min),
        PORT: String(port),
      },
      stdio: 'inherit',
    });

    children.add(child);

    return waitForServer(child, port);
  };

  beforeAll(async () => {
    const db = connect(database, 0);

    try {
      await db.begin(async (tx) => {
        await tx.file('sql/schema.sql');
        await tx.file('specs/fixtures/locations.sql');
      });
    } finally {
      await db.end();
    }

    api = await start(18090, 30);
  }, 15000);

  spec('should report readiness with populated tables', async () => {
    expect((await fetch('http://127.0.0.1:18090/ready')).status).toBe(204);
  });

  const lookup = async (ip: string, status = 200, port = 18090) => {
    const res = await fetch(
      `http://127.0.0.1:${port}/v1/resolve?ip=${encodeURIComponent(ip)}`,
    );

    expect(res.status).toBe(status);

    return res.json();
  };

  spec('should resolve the same location with and without HTTP', async () => {
    if (!database) {
      throw new Error('Missing test database');
    }

    const client = await createNearbyCity({ databaseUrl: database });
    const strict = await createNearbyCity({
      databaseUrl: database,
      minAreaKm2: 505,
    });

    try {
      for (const ip of ['192.0.2.1', '2001:db8::1']) {
        const result = await client.resolve(ip);

        expect(result).toEqual(await lookup(ip));

        if (result.success) {
          result.nearestBigCity.name = 'Changed';
        }

        expect(await client.resolve(ip)).toEqual(await lookup(ip));
      }

      const partial = await strict.resolve('192.0.2.1');

      expect(partial.city?.name).toBe('Kobuleti');
      expect(partial.nearestBigCity).toBeNull();
      expect(partial.error?.code).toBe('NO_NEARBY_BIG_CITY');
    } finally {
      await Promise.all([client.close(), strict.close()]);
    }
  });

  spec(
    'should share successful lookups across HTTP and NGINX during a lock',
    async () => {
      const warm = await lookup('192.0.2.130');
      const db = connect(database, 0);

      try {
        await db.begin(async (tx) => {
          await tx`LOCK TABLE cities IN ACCESS EXCLUSIVE MODE`;

          expect(await lookup('192.0.2.130')).toEqual(warm);

          const headers = await fetch(
            'http://127.0.0.1:18090/internal/headers?ip=192.0.2.130',
          );

          expect(headers.headers.get('x-nearest-big-city')).toBe('Tbilisi');

          const timeout = await lookup('192.0.2.77', 503);

          expect(timeout.error.code).toBe('LOOKUP_TIMEOUT');
          expect(timeout.error.retryable).toBe(true);
        });
      } finally {
        await db.end();
      }
    },
  );

  spec(
    'should return a retryable error when the database is unavailable',
    async () => {
      await start(18094, 30, 'postgres://unavailable@127.0.0.1:1/nearby');

      expect((await fetch('http://127.0.0.1:18094/ready')).status).toBe(503);

      const unavailable = await fetch(
        'http://127.0.0.1:18094/v1/resolve?ip=192.0.2.1',
      );

      expect(unavailable.status).toBe(503);
      expect(unavailable.headers.get('Retry-After')).toBe('1');
      expect((await unavailable.json()).error.code).toBe('DATABASE_UNAVAILABLE');
    },
  );

  spec(
    'should use the longest IP prefix and search without a radius limit',
    async () => {
      const result = await lookup('192.0.2.1');

      expect(result.country.code).toBe('GE');
      expect(result.city.name).toBe('Kobuleti');
      expect(result.city.accuracyRadiusKm).toBe(50);
      expect(result.nearestBigCity.name).toBe('Batumi');
      expect(result.nearestBigCity.latitude).toBe(41.6168);
      expect(result.nearestBigCity.longitude).toBe(41.6367);
      expect(Math.abs(result.nearestBigCity.distanceKm - 25.6) < 0.1).toBeTruthy();
      expect((await lookup('192.0.2.130')).nearestBigCity.name).toBe('Tbilisi');
      expect((await lookup('2001:db8::1')).nearestBigCity.name).toBe('Kutaisi');
      expect(
        (await lookup('198.51.100.4')).nearestBigCity.distanceKm > 1000,
      ).toBeTruthy();
    },
  );

  spec('should identify invalid IPs and incomplete datasets', async () => {
    for (const [ip, status, code] of [
      ['224.0.0.1', 400, 'UNSUPPORTED_IP'],
      ['bad', 400, 'INVALID_IP'],
      ['10.0.0.1', 400, 'PRIVATE_IP'],
      ['::1', 400, 'PRIVATE_IP'],
      ['203.0.113.1', 404, 'GEOLOCATION_FAILED'],
      ['198.51.100.1', 404, 'COORDINATES_NOT_FOUND'],
      ['198.51.100.2', 404, 'COUNTRY_NOT_SUPPORTED'],
      ['198.51.100.3', 404, 'COUNTRY_NOT_FOUND'],
    ] satisfies [string, number, ErrorCode][]) {
      const body = await lookup(ip, status);

      expect(body.error.code).toBe(code);
      expect(body.nearestBigCity).toBe(null);
    }
  });

  spec('should return problem details for invalid requests', async () => {
    for (const [path, method, status, reason] of [
      ['/v1/resolve', 'GET', 400, 'MISSING_IP'],
      ['/v1/resolve?ip=a&ip=b', 'GET', 400, 'DUPLICATE_IP'],
      ['/v1/resolve', 'POST', 405, 'METHOD_NOT_ALLOWED'],
      ['/missing', 'GET', 404, 'ROUTE_NOT_FOUND'],
    ] satisfies [string, string, number, ErrorCode][]) {
      const response = await fetch(`http://127.0.0.1:18090${path}`, { method });

      expect(response.status).toBe(status);
      expect(response.headers.get('content-type')).toBe('application/problem+json');

      const body = await response.json();

      expect(body.instance).toBe(`urn:uuid:${response.headers.get('x-request-id')}`);
      expect(body.error.details[0].reason).toBe(reason);
    }
  });

  spec('should preserve the location when no city qualifies', async () => {
    await start(18091, 505);

    const partial = await lookup('192.0.2.1', 404, 18091);

    expect(partial.status).toBe(404);
    expect(partial.success).toBe(false);
    expect(partial.error.details[0].reason).toBe('NO_NEARBY_BIG_CITY');
    expect(partial.error.details[0].metadata).toEqual({
      countryCode: 'GE',
      minAreaKm2: '505',
    });
    expect(partial.error.retryable).toBe(false);
    expect(partial.city.name).toBe('Kobuleti');
    expect(partial.nearestBigCity).toBe(null);
    expect(partial.error.code).toBe('NO_NEARBY_BIG_CITY');
    expect(partial.error.message).toMatch(/No city in/);

    const internal = await fetch(
      'http://127.0.0.1:18091/internal/headers?ip=192.0.2.1',
    );

    expect(internal.status).toBe(204);
    expect(internal.headers.get('x-geo-error')).toBe('NO_NEARBY_BIG_CITY');
    expect(internal.headers.get('x-country-code')).toBe('GE');
    expect(internal.headers.get('x-city')).toBe('Kobuleti');
    expect(internal.headers.get('x-nearest-big-city')).toBe(null);
    expect(await internal.text()).toBe('');
  });

  spec('should invalidate cached results on a committed notification', async () => {
    const db = connect(database, 0);

    try {
      expect((await lookup('192.0.2.130')).nearestBigCity.name).toBe('Tbilisi');

      await db.begin(async (tx) => {
        await tx`UPDATE cities SET name = 'Updated' WHERE name = 'Tbilisi'`;
        await tx`NOTIFY nearby_city_import`;

        expect((await lookup('192.0.2.130')).nearestBigCity.name).toBe('Tbilisi');
      });

      for (let i = 0; i < 50; i++) {
        if ((await lookup('192.0.2.130')).nearestBigCity.name === 'Updated') {
          return;
        }

        await wait(20);
      }

      throw new Error('Cache was not invalidated');
    } finally {
      await db.end();
    }
  });

  spec(
    'should replace spoofed headers and fall back when the API stops',
    async () => {
      const dir = createDirectory();
      const echo = createServer((req, res) => res.end(JSON.stringify(req.headers)));

      echo.listen(18092, '127.0.0.1');

      await once(echo, 'listening');

      onTestFinished(() => {
        echo.close();
      });

      const example = join(process.cwd(), 'examples', 'nginx');
      const conf = readFileSync(join(example, 'nearby-city.conf'), 'utf8')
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
include "${join(example, 'headers.conf')}";
proxy_pass http://127.0.0.1:18092;
}
}
}`,
      );

      const nginx = spawn(
        'nginx',
        ['-e', 'stderr', '-p', `${dir}/`, '-c', 'nginx.conf', '-g', 'daemon off;'],
        { stdio: 'inherit' },
      );

      onTestFinished(async () => {
        if (nginx.exitCode === null && nginx.signalCode === null && nginx.pid) {
          const closed = once(nginx, 'exit');

          nginx.kill();

          await closed;
        }
      });

      const viaProxy = async () => {
        const response = await fetch('http://127.0.0.1:18093/path', {
          headers: { 'X-City': 'fake', 'X-Nearest-Big-City': 'spoof' },
        });

        expect(response.status).toBe(200);

        return response.json();
      };

      await waitForServer(nginx, 18093);

      const headers = await viaProxy();

      expect(headers['x-city']).toBe('Kobuleti');
      expect(headers['x-nearest-big-city']).toBe('Batumi');
      expect(headers['x-country-code']).toBe('GE');

      api.kill();

      await once(api, 'exit');

      const fallback = await viaProxy();

      expect(fallback['x-city']).toBe(undefined);
      expect(fallback['x-nearest-big-city']).toBe(undefined);
    },
  );
});
