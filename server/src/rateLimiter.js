/**
 * Simple in-memory fixed/sliding window rate limiter keyed by client IP.
 * Suitable for single-instance hackathon deployments; swap for Redis in multi-node production.
 */
export function createRateLimiter({ windowMs = 60000, maxRequests = 20, nowFn = Date.now } = {}) {
  const hits = new Map();

  function prune(now) {
    for (const [key, timestamps] of hits.entries()) {
      const fresh = timestamps.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        hits.delete(key);
      } else {
        hits.set(key, fresh);
      }
    }
  }

  return {
    check(key = 'unknown') {
      const now = nowFn();
      const bucket = (hits.get(key) || []).filter((t) => now - t < windowMs);

      if (hits.size > 500) {
        prune(now);
      }

      if (bucket.length >= maxRequests) {
        const oldest = bucket[0];
        const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
        hits.set(key, bucket);
        return { allowed: false, remaining: 0, retryAfterSec };
      }

      bucket.push(now);
      hits.set(key, bucket);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - bucket.length),
        retryAfterSec: 0,
      };
    },
    reset() {
      hits.clear();
    },
  };
}
