import type { NearbyCity } from '../data/types/city.ts';

const createCache = (size: number, ttlMs: number) => {
  const entries = new Map<number, { city: NearbyCity; expiresAt: number }>();

  const get = (id: number) => {
    const entry = entries.get(id);

    if (!entry) {
      return;
    }

    entries.delete(id);

    if (entry.expiresAt <= performance.now()) {
      return;
    }

    // Refresh recency without extending the lifetime of the database result.
    entries.set(id, entry);

    return entry.city;
  };

  const set = (id: number, city: NearbyCity) => {
    if (entries.size >= size) {
      const oldest = entries.keys().next();

      if (!oldest.done) {
        entries.delete(oldest.value);
      }
    }

    entries.set(id, { city, expiresAt: performance.now() + ttlMs });
  };

  return { get, set };
};

export { createCache };
