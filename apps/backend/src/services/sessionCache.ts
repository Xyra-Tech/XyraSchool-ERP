import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface CachedSession {
  token: string;
  userId: string;
  role: string;
  expiresAt: string; // ISO string
}

interface CacheFileFormat {
  portal: Record<string, CachedSession>;
  staff: Record<string, CachedSession>;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CACHE_FILE = path.resolve(__dirname, '../../.sessions-dev.json');

function readCache(): CacheFileFormat {
  try {
    if (fs.existsSync(CACHE_FILE)) {
      const raw = fs.readFileSync(CACHE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        portal: parsed.portal || {},
        staff: parsed.staff || {},
      };
    }
  } catch {
    // Ignore corrupt cache
  }
  return { portal: {}, staff: {} };
}

function writeCache(data: CacheFileFormat): void {
  try {
    fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch {
    // Non-fatal if filesystem is restricted
  }
}

export function saveCachedSession(
  type: 'portal' | 'staff',
  token: string,
  session: { userId: string; role: string; expiresAt: Date }
): void {
  const cache = readCache();
  cache[type][token] = {
    token,
    userId: session.userId,
    role: session.role,
    expiresAt: session.expiresAt.toISOString(),
  };
  writeCache(cache);
}

export function removeCachedSession(type: 'portal' | 'staff', token: string): void {
  const cache = readCache();
  if (cache[type][token]) {
    delete cache[type][token];
    writeCache(cache);
  }
}

export function loadCachedSessions<T extends { token: string; userId: string; role: any; expiresAt: Date }>(
  type: 'portal' | 'staff'
): Map<string, T> {
  const result = new Map<string, T>();
  const cache = readCache();
  const bucket = cache[type] || {};
  const now = new Date();

  let modified = false;
  for (const [token, item] of Object.entries(bucket)) {
    const expiresAt = new Date(item.expiresAt);
    if (expiresAt > now) {
      result.set(token, {
        token: item.token || token,
        userId: item.userId,
        role: item.role,
        expiresAt,
      } as T);
    } else {
      delete bucket[token];
      modified = true;
    }
  }

  if (modified) {
    writeCache(cache);
  }

  return result;
}

export function findCachedSession<T extends { token: string; userId: string; role: any; expiresAt: Date }>(
  type: 'portal' | 'staff',
  token: string
): T | null {
  const cache = readCache();
  const item = cache[type]?.[token];
  if (!item) return null;
  const expiresAt = new Date(item.expiresAt);
  if (expiresAt > new Date()) {
    return {
      token: item.token || token,
      userId: item.userId,
      role: item.role,
      expiresAt,
    } as T;
  }
  removeCachedSession(type, token);
  return null;
}
