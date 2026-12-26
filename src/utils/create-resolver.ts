import { connect } from '#database/connect.ts';
import { isReady } from '#database/is-ready.ts';
import type { LookupResult } from '#types/lookup-result.ts';
import type { Parameters } from '#types/parameters.ts';
import { createLookup } from '#utils/create-lookup.ts';
import type { validateIp } from '#utils/validate-ip.ts';

const createResolver = async (parameters: Parameters) => {
  const { cacheTtlMs: ttl = 30000, databaseUrl, minAreaKm2: area = 30 } = parameters;

  if (!Number.isFinite(area) || area < 0) {
    throw new Error('Invalid MIN_AREA_KM2');
  }

  if (!Number.isSafeInteger(ttl) || ttl < 0) {
    throw new Error('Invalid CACHE_TTL_MS');
  }

  const db = connect(databaseUrl);

  const { dispose, lookup } = await createLookup(db, area, ttl);

  let closing: Promise<void> | undefined;

  const close = () => {
    if (!closing) {
      dispose();

      closing = db.end();
    }

    return closing;
  };

  const resolve = async (
    input: ReturnType<typeof validateIp>,
    requestId: string,
  ): Promise<LookupResult> => {
    if (closing) {
      throw new Error('Nearby City is closed');
    }

    if ('code' in input) {
      return { code: input.code, row: null };
    }

    return lookup(input.ip, requestId);
  };

  return { area, close, resolve, isReady: () => isReady(db) };
};

export { createResolver };
