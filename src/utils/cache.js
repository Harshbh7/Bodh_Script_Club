const CACHE_PREFIX = 'bsc_cache_';
const DEFAULT_TTL = 5 * 60 * 1000;

const CACHE_GROUPS = {
  events: ['events-list', 'my-registrations'],
  members: ['members-list'],
  testimonials: ['testimonials-approved'],
  gallery: ['gallery-images'],
  about: ['about-data'],
};

export const cache = {
  get(key) {
    try {
      const item = localStorage.getItem(CACHE_PREFIX + key);
      if (!item) return null;

      const { data, timestamp, ttl } = JSON.parse(item);
      const now = Date.now();

      if (now - timestamp > ttl) {
        localStorage.removeItem(CACHE_PREFIX + key);
        return null;
      }

      return data;
    } catch {
      return null;
    }
  },

  set(key, data, ttl = DEFAULT_TTL) {
    try {
      const item = {
        data,
        timestamp: Date.now(),
        ttl
      };
      localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(item));
    } catch (e) {
      console.warn('Cache set failed:', e);
    }
  },

  remove(key) {
    localStorage.removeItem(CACHE_PREFIX + key);
  },

  invalidateGroup(group) {
    const keys = CACHE_GROUPS[group];
    if (keys) {
      keys.forEach(key => this.remove(key));
    }
  },

  invalidateAll() {
    Object.keys(CACHE_GROUPS).forEach(group => this.invalidateGroup(group));
  },

  clear() {
    Object.keys(localStorage)
      .filter(k => k.startsWith(CACHE_PREFIX))
      .forEach(k => localStorage.removeItem(k));
  }
};

export function fetchWithCache(key, fetchFn, ttl = DEFAULT_TTL) {
  const cached = cache.get(key);

  if (cached) {
    fetchFn().then(response => {
      const data = response.data ?? response;
      cache.set(key, data, ttl);
    }).catch(() => {});

    return Promise.resolve({ data: cached, fromCache: true });
  }

  return fetchFn().then(response => {
    const data = response.data ?? response;
    cache.set(key, data, ttl);
    return { data, fromCache: false };
  });
}
