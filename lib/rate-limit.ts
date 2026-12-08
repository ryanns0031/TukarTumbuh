import { createHash } from "node:crypto";
import { db } from "@/lib/prisma";

function digest(value: string) { return createHash("sha256").update(value).digest("hex"); }
const localBuckets = new Map<string, { hits: number; expiresAt: number }>();

function localRateLimit(keys: Set<string>, maximum: number, windowMs: number, now: number) {
  if (localBuckets.size > 5000) {
    for (const [key, bucket] of localBuckets) if (bucket.expiresAt <= now) localBuckets.delete(key);
  }
  for (const id of keys) {
    const current = localBuckets.get(id);
    const bucket = !current || current.expiresAt <= now
      ? { hits: 1, expiresAt: now + windowMs }
      : { ...current, hits: current.hits + 1 };
    localBuckets.set(id, bucket);
    if (bucket.hits > maximum) return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt - now) / 1000)) };
  }
  return { allowed: true as const, retryAfterSeconds: 0, retryAt: new Date(now + windowMs) };
}

export async function enforceRateLimit(request: Request, scope: string, maximum: number, windowMs: number, identity?: string) {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + windowMs);
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || request.headers.get("x-real-ip") || "unknown-client";
  const keys = new Set([digest(`${scope}:ip:${ip}`), ...(identity ? [digest(`${scope}:identity:${identity.trim().toLowerCase()}`)] : [])]);
  if (Math.random() < 0.02) await db().rateLimitBucket.deleteMany({ where: { expiresAt: { lt: new Date(now.getTime() - 24 * 60 * 60_000) } } }).catch(() => undefined);
  let retryAt = expiresAt;
  try {
    for (const id of keys) {
      const [bucket] = await db().$queryRaw<{ hits: number; expiresAt: Date }[]>`
        INSERT INTO "RateLimitBucket" ("id", "hits", "expiresAt")
        VALUES (${id}, 1, ${expiresAt})
        ON CONFLICT ("id") DO UPDATE SET
          "hits" = CASE WHEN "RateLimitBucket"."expiresAt" <= ${now} THEN 1 ELSE "RateLimitBucket"."hits" + 1 END,
          "expiresAt" = CASE WHEN "RateLimitBucket"."expiresAt" <= ${now} THEN ${expiresAt} ELSE "RateLimitBucket"."expiresAt" END
        RETURNING "hits", "expiresAt"
      `;
      if (!bucket) throw new Error("RATE_LIMIT_BUCKET_UNAVAILABLE");
      if (bucket.expiresAt > retryAt) retryAt = bucket.expiresAt;
      if (bucket.hits > maximum) return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt.getTime() - now.getTime()) / 1000)) };
    }
    return { allowed: true as const, retryAfterSeconds: 0, retryAt };
  } catch {
    // Fallback per proses menjaga autentikasi tetap bisa dipakai sampai migrasi DB diterapkan.
    return localRateLimit(keys, maximum, windowMs, now.getTime());
  }
}
