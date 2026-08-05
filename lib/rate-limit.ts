/**
 * A token bucket per client, held in memory.
 *
 * This exists because /api/intake is public, unauthenticated, and spends
 * real money on the Anthropic API once per request. Shipping that uncapped
 * behind a "deploy this to Vercel" instruction would be handing anyone who
 * finds the URL a bill.
 *
 * In-memory means per-instance, so it is a speed bump rather than a
 * guarantee: a serverless deployment with many cold instances multiplies
 * the effective limit. For a demo that is the right trade, and the honest
 * description of it. A real deployment wants Redis or the platform's own
 * rate limiter.
 */
interface Bucket {
  tokens: number;
  updatedAt: number;
}

const buckets = new Map<string, Bucket>();

const CAPACITY = 5;
const REFILL_MS = 60_000;
/** Stops the map growing without bound on a long-lived server. */
const MAX_TRACKED = 5_000;

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  capacity = CAPACITY,
  refillMs = REFILL_MS,
): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_TRACKED) {
    for (const [k, b] of buckets) {
      if (now - b.updatedAt > refillMs * 2) buckets.delete(k);
    }
  }

  const bucket = buckets.get(key) ?? { tokens: capacity, updatedAt: now };

  const refilled = Math.floor(((now - bucket.updatedAt) / refillMs) * capacity);
  if (refilled > 0) {
    bucket.tokens = Math.min(capacity, bucket.tokens + refilled);
    bucket.updatedAt = now;
  }

  if (bucket.tokens <= 0) {
    buckets.set(key, bucket);
    const waitMs = refillMs / capacity - (now - bucket.updatedAt);
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(waitMs / 1000)),
    };
  }

  bucket.tokens -= 1;
  buckets.set(key, bucket);
  return { ok: true, remaining: bucket.tokens, retryAfterSeconds: 0 };
}

/**
 * Best-effort client identity. Proxy headers are spoofable, so this is not
 * an access control mechanism, only a cost guard.
 */
export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/** Test helper. Never called by application code. */
export function resetRateLimits(): void {
  buckets.clear();
}
