import { Redis } from "@upstash/redis";

let redisClient: Redis | null = null;
let redisDisabled = false;

function getRedisClient(): Redis | null {
  if (redisDisabled) {
    return null;
  }

  if (redisClient) {
    return redisClient;
  }

  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;

  if (!url || !token) {
    console.warn(
      "Redis disabled - UPSTASH_REDIS_REST_URL or UPSTASH_REDIS_REST_TOKEN missing"
    );
    redisDisabled = true;
    return null;
  }

  redisClient = new Redis({
    url,
    token,
  });

  return redisClient;
}

export async function getCachedValue<T>(
  key: string
): Promise<T | null> {
  const redis = getRedisClient();

  if (!redis) {
    return null;
  }

  try {
    return (await redis.get(key)) as T | null;
  } catch (error) {
    console.error("Redis GET error:", error);
    return null;
  }
}

export async function setCachedValue<T>(
  key: string,
  value: T,
  ttlSeconds: number
): Promise<void> {
  const redis = getRedisClient();

  if (!redis) {
    return;
  }

  try {
    await redis.set(key, value, {
      ex: ttlSeconds,
    });
  } catch (error) {
    console.error("Redis SET error:", error);
  }
}

export async function cacheValue<T>(
  key: string,
  ttlSeconds: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const cached = await getCachedValue<T>(key);

  if (cached !== null) {
    return cached;
  }

  const value = await fetcher();

  await setCachedValue(
    key,
    value,
    ttlSeconds
  );

  return value;
}

type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

const memoryRateLimits = new Map<
  string,
  { count: number; resetAt: number }
>();

export async function consumeRateLimit(
  key: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const redis = getRedisClient();

  if (redis) {
    try {
      const count = await redis.incr(key);

      if (count === 1) {
        await redis.expire(key, windowSeconds);
      }

      const ttl = await redis.ttl(key);

      return {
        allowed: count <= limit,
        remaining: Math.max(0, limit - count),
        retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch (error) {
      console.error("Redis rate-limit error:", error);
      // Fall through to the per-instance limiter below.
    }
  }

  const now = Date.now();
  const existing = memoryRateLimits.get(key);

  if (!existing || existing.resetAt <= now) {
    memoryRateLimits.set(key, {
      count: 1,
      resetAt: now + windowSeconds * 1000,
    });

    return {
      allowed: true,
      remaining: Math.max(0, limit - 1),
      retryAfterSeconds: windowSeconds,
    };
  }

  existing.count += 1;

  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    retryAfterSeconds: Math.max(
      1,
      Math.ceil((existing.resetAt - now) / 1000)
    ),
  };
}
