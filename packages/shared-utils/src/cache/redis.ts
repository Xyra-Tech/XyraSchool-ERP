// ==============================================================================
// XyraTech School ERP — Upstash Redis REST Client
// Singapore (ap-southeast-1), TLS-enabled, server-side only.
// ==============================================================================

import { Redis } from '@upstash/redis';

let redisInstance: Redis | null = null;
let isRedisConfigured = false;

export function getRedisClient(): Redis | null {
  if (redisInstance) return redisInstance;

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    if (process.env.NODE_ENV !== 'test') {
      console.warn('[Cache] UPSTASH_REDIS_REST_URL or TOKEN not set. Operating in DB-only mode.');
    }
    return null;
  }

  try {
    redisInstance = new Redis({
      url,
      token,
      retry: {
        retries: 2,
        backoff: (retryCount) => Math.min(Math.exp(retryCount) * 50, 500),
      },
    });
    isRedisConfigured = true;
    return redisInstance;
  } catch (err) {
    console.error('[Cache] Failed to initialize Upstash Redis client:', err);
    return null;
  }
}

export function isRedisAvailable(): boolean {
  return isRedisConfigured && redisInstance !== null;
}
