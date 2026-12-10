import crypto from 'crypto';
import { redisClient, getRedisStatus } from '../config/redis';
import { env } from '../config/env';
import { AppError } from '../middleware/errorHandler';

export interface LockResult {
  acquired: boolean;
  lockKey: string;
  lockToken: string;
  engine: 'redis' | 'memory';
}

// In-memory fallback lock store for when Redis is offline
const memoryLockStore = new Map<string, { token: string; expiresAt: number }>();

const MIN_LOCK_TTL_MS = 500;
const MAX_LOCK_TTL_MS = 60_000;

const clampTtlMs = (ttlMs?: number): number => {
  const raw = typeof ttlMs === 'number' && Number.isFinite(ttlMs) ? ttlMs : env.LOCK_TTL_MS;
  return Math.min(MAX_LOCK_TTL_MS, Math.max(MIN_LOCK_TTL_MS, Math.round(raw)));
};

// Atomic Lua script to release lock ONLY if token matches
const RELEASE_LOCK_LUA = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`;

/**
 * Acquires a distributed lock on a resource key.
 * Validates lockKey, clamps TTL to [500ms, 60000ms], uses atomic Redis NX+PX when connected,
 * and falls back to NX memory store if Redis is offline.
 */
export const acquireLock = async (
  resourceKey: string,
  ttlMs?: number
): Promise<LockResult> => {
  if (!resourceKey || typeof resourceKey !== 'string' || !resourceKey.trim()) {
    throw new AppError('lockKey must be a non-empty string', 400, 'LOCK_PARAM_REQUIRED');
  }

  const lockKey = resourceKey.trim();
  const ttl = clampTtlMs(ttlMs);
  const lockToken = crypto.randomUUID();
  const redisStatus = getRedisStatus();

  if (redisStatus.connected) {
    try {
      // Atomic SET with NX (only if Not eXists) and PX (millisecond TTL)
      const res = await redisClient.set(lockKey, lockToken, 'PX', ttl, 'NX');
      if (res === 'OK') {
        return {
          acquired: true,
          lockKey,
          lockToken,
          engine: 'redis',
        };
      }
      return {
        acquired: false,
        lockKey,
        lockToken,
        engine: 'redis',
      };
    } catch (err) {
      // If Redis call fails mid-operation, gracefully fall through to memory store
      console.warn('[DistributedLock] Redis acquire failed, falling back to memory store:', err);
    }
  }

  // Memory fallback with identical NX + TTL semantics
  const now = Date.now();
  const existing = memoryLockStore.get(lockKey);

  // Evict expired lock if present
  if (existing && existing.expiresAt <= now) {
    memoryLockStore.delete(lockKey);
  }

  if (memoryLockStore.has(lockKey)) {
    return {
      acquired: false,
      lockKey,
      lockToken,
      engine: 'memory',
    };
  }

  memoryLockStore.set(lockKey, {
    token: lockToken,
    expiresAt: now + ttl,
  });

  return {
    acquired: true,
    lockKey,
    lockToken,
    engine: 'memory',
  };
};

/**
 * Releases a distributed lock using token matching to prevent releasing another worker's lock.
 * Safely logs transient cleanup errors without throwing so primary outcomes are never masked.
 */
export const releaseLock = async (
  lockKey: string,
  lockToken: string
): Promise<boolean> => {
  if (!lockKey || !lockToken) {
    return false;
  }

  const redisStatus = getRedisStatus();

  if (redisStatus.connected) {
    try {
      const result = await redisClient.eval(RELEASE_LOCK_LUA, 1, lockKey, lockToken);
      return result === 1;
    } catch (err) {
      console.warn(`[DistributedLock] Redis release failed for '${lockKey}':`, err);
      // Fall through to memory cleanup check
    }
  }

  try {
    const existing = memoryLockStore.get(lockKey);
    if (existing && existing.token === lockToken) {
      memoryLockStore.delete(lockKey);
      return true;
    }
  } catch (err) {
    console.warn(`[DistributedLock] Memory release cleanup error for '${lockKey}':`, err);
  }

  return false;
};

/**
 * Scopes and executes a critical function inside a tenant-isolated distributed lock.
 * Lock key: `ledgerguard:lock:${tenantId}:${idempotencyKey}`.
 *
 * Throws 409 LOCK_CONTENTION if the lock is currently held.
 * Always releases the lock in a finally block without masking primary errors.
 */
export const withDistributedLock = async <T>(
  tenantId: string,
  idempotencyKey: string,
  fn: () => Promise<T>,
  ttlMs?: number
): Promise<{ result: T; lockEngine: 'redis' | 'memory' }> => {
  const trimmedTenantId = typeof tenantId === 'string' ? tenantId.trim() : '';
  const trimmedKey = typeof idempotencyKey === 'string' ? idempotencyKey.trim() : '';

  if (!trimmedTenantId || !trimmedKey) {
    throw new AppError(
      'tenantId and idempotencyKey are required for distributed lock',
      400,
      'LOCK_PARAM_REQUIRED'
    );
  }

  const lockKey = `ledgerguard:lock:${trimmedTenantId}:${trimmedKey}`;
  const lock = await acquireLock(lockKey, ttlMs);

  if (!lock.acquired) {
    const mode: 'redis' | 'memory-fallback' =
      lock.engine === 'redis' ? 'redis' : 'memory-fallback';
    throw new AppError(
      `Lock contention on '${lock.lockKey}' (mode: ${mode}). Concurrent transaction already in progress for idempotency key '${trimmedKey}'.`,
      409,
      'LOCK_CONTENTION'
    );
  }

  try {
    const result = await fn();
    return {
      result,
      lockEngine: lock.engine,
    };
  } finally {
    await releaseLock(lock.lockKey, lock.lockToken).catch((err) => {
      console.warn(`[DistributedLock] Unexpected release error for '${lock.lockKey}':`, err);
    });
  }
};
