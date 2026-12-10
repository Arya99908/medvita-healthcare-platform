type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/**
 * Lightweight bounded per-instance rate limiter protecting billing, auth, export, and AI endpoints.
 */
export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  if (buckets.size > 500) {
    for (const [k, b] of buckets) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitsForTest() {
  buckets.clear();
}

/**
 * Extracts a bounded client IP identifier for pre-authentication rate-limit keys.
 */
export function getClientIpKey(request?: Request): string {
  if (!request) return "local";
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  const candidate = (forwarded?.split(",")[0] ?? realIp ?? "unknown").trim().slice(0, 64);
  return candidate || "unknown";
}

/**
 * Verifies same-origin browser requests against Sec-Fetch-Site, Origin, Referer, and Host (CORS/CSRF guard).
 */
export function assertSameOrigin(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const rawHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  const host = rawHost?.split(",")[0]?.trim();

  const origin = request.headers.get("origin");
  if (origin) {
    if (!host) return true;
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer && host) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }

  return true;
}
