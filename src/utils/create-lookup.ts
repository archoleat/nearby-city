import type { Sql } from 'postgres';

import { resolve } from '#database/resolve.ts';
import type { LookupResult } from '#types/lookup-result.ts';

const createLookup = async (db: Sql, area: number, ttlMs: number) => {
  const entries = new Map<string, { expires: number; result: LookupResult }>();
  let timer: NodeJS.Timeout | undefined;
  let generation = 0;
  let listening = false;
  let retryAt = 0;

  const invalidate = () => {
    entries.clear();

    generation++;
  };

  const subscribe = () => {
    retryAt = Infinity;

    return db
      .listen(
        'nearby_city_import',
        invalidate,
        () => {
          invalidate();

          listening = true;
        },
        () => {
          listening = false;

          invalidate();
        },
      )
      .catch(() => {
        retryAt = performance.now() + 5000;
      });
  };

  if (ttlMs > 0) {
    await subscribe();

    timer = setInterval(() => {
      const now = performance.now();

      for (const [ip, entry] of entries) {
        if (entry.expires <= now) {
          entries.delete(ip);
        }
      }
    }, 30000).unref();
  }

  const lookup = async (ip: string, requestId: string): Promise<LookupResult> => {
    const now = performance.now();

    if (!listening) {
      if (ttlMs > 0 && now >= retryAt) {
        void subscribe();
      }

      return resolve(db, ip, area, requestId);
    }

    const cached = entries.get(ip);

    if (cached && cached.expires > now) {
      entries.delete(ip);

      entries.set(ip, cached);

      return cached.result;
    }

    const started = generation;
    const result = await resolve(db, ip, area, requestId);

    // A query started before an import must not repopulate the new snapshot.
    if (result.code === null && started === generation) {
      entries.set(ip, { result, expires: now + ttlMs });

      if (entries.size > 4096) {
        const oldest = entries.keys().next();

        if (!oldest.done) {
          entries.delete(oldest.value);
        }
      }
    }

    return result;
  };

  const dispose = () => {
    clearInterval(timer);

    invalidate();
  };

  return { dispose, lookup };
};

export { createLookup };
