// ==============================================================================
// XyraTech School ERP — Resilient Cache Service Layer
// Wraps Upstash Redis. Guaranteed graceful degradation to Supabase on failure.
// ==============================================================================

import { getRedisClient } from './redis';
import { CacheTTL } from './cache-keys';

export class CacheService {
  /**
   * Retrieves a parsed JSON value from cache, or null if missing or on Redis error.
   */
  static async get<T>(key: string): Promise<T | null> {
    const client = getRedisClient();
    if (!client) return null;

    try {
      const data = await client.get<T>(key);
      return data ?? null;
    } catch (error) {
      console.warn(`[Cache:GET] Failed for key "${key}", falling back to DB:`, (error as Error).message);
      return null;
    }
  }

  /**
   * Saves a value to cache with an optional TTL in seconds.
   */
  static async set<T>(key: string, value: T, ttlSeconds: number = CacheTTL.SHORT_5M): Promise<boolean> {
    const client = getRedisClient();
    if (!client) return false;

    try {
      await client.set(key, value, { ex: ttlSeconds });
      return true;
    } catch (error) {
      console.warn(`[Cache:SET] Failed for key "${key}":`, (error as Error).message);
      return false;
    }
  }

  /**
   * Cache-aside helper: returns cached value if present, else computes fetchFn, caches result, and returns.
   * If Redis is down, executes fetchFn directly without interruption.
   */
  static async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlSeconds: number = CacheTTL.SHORT_5M
  ): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    const fresh = await fetchFn();
    if (fresh !== null && fresh !== undefined) {
      // Background write to cache without blocking response
      this.set(key, fresh, ttlSeconds).catch(() => undefined);
    }
    return fresh;
  }

  /**
   * Deletes a specific cache key.
   */
  static async delete(key: string): Promise<boolean> {
    const client = getRedisClient();
    if (!client) return false;

    try {
      const deleted = await client.del(key);
      return deleted > 0;
    } catch (error) {
      console.warn(`[Cache:DEL] Failed for key "${key}":`, (error as Error).message);
      return false;
    }
  }

  /**
   * Invalidates all cache keys for a given school tenant.
   * Clears summary, settings, profile, and academic caches.
   */
  static async invalidateSchool(schoolId: string): Promise<void> {
    const client = getRedisClient();
    if (!client) return;

    try {
      const keys = [
        `school:${schoolId}:profile`,
        `school:${schoolId}:settings`,
        `school:${schoolId}:dashboard:summary`,
        `school:${schoolId}:academic_years`,
        `school:${schoolId}:classes`,
        `school:${schoolId}:departments`,
        `school:${schoolId}:timetable:current`,
        `school:${schoolId}:staff:directory`,
      ];
      await client.del(...keys);
    } catch (error) {
      console.warn(`[Cache:INVALIDATE] Failed for school "${schoolId}":`, (error as Error).message);
    }
  }
}
