#!/usr/bin/env bash
set -euo pipefail

bun pm pack --ignore-scripts --filename "$RUNNER_TEMP/nearby-city.tgz"

tar -tzf "$RUNNER_TEMP/nearby-city.tgz" > "$RUNNER_TEMP/files"

if grep -E '^package/(examples|specs|src)/' "$RUNNER_TEMP/files"; then
  echo 'Examples, specs and sources must stay out of the package.' >&2

  exit 1
fi

mkdir "$RUNNER_TEMP/consumer"

cd "$RUNNER_TEMP/consumer"

echo '{"private":true}' > package.json

bun add --ignore-scripts "$RUNNER_TEMP/nearby-city.tgz"

node --input-type=module <<'JS'
import assert from 'node:assert/strict';

import { createNearbyCity } from '@archoleat/nearby-city';
import { createNearbyCityServer } from '@archoleat/nearby-city/http';

const client = await createNearbyCity({
  cacheTtlMs: 0,
  databaseUrl: 'postgres://localhost:1/unused',
});

assert.equal(typeof createNearbyCityServer, 'function');
assert.equal((await client.resolve('::1')).error.code, 'PRIVATE_IP');

await client.close();
JS
