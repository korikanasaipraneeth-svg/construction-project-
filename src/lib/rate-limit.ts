import { query } from "./db";

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
  retryAfterSeconds: number;
}

export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const safeKey = bucketKey.slice(0, 250);
  const res = await query<{ count: number; reset_at: Date }>(
    `INSERT INTO rate_limit_buckets (bucket_key, count, reset_at)
     VALUES ($1, 1, NOW() + ($2 || ' seconds')::interval)
     ON CONFLICT (bucket_key) DO UPDATE SET
       count = CASE
         WHEN rate_limit_buckets.reset_at <= NOW() THEN 1
         ELSE rate_limit_buckets.count + 1
       END,
       reset_at = CASE
         WHEN rate_limit_buckets.reset_at <= NOW() THEN NOW() + ($2 || ' seconds')::interval
         ELSE rate_limit_buckets.reset_at
       END
     RETURNING count, reset_at`,
    [safeKey, String(windowSeconds)]
  );

  const row = res.rows[0];
  const resetAt = new Date(row.reset_at);
  const remaining = Math.max(0, maxRequests - row.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((resetAt.getTime() - Date.now()) / 1000));

  // Opportunistic lightweight pruning so expired buckets do not accumulate unboundedly
  if (Math.random() < 0.02) {
    void query(`DELETE FROM rate_limit_buckets WHERE reset_at < NOW() - INTERVAL '5 minutes'`).catch(
      () => {}
    );
  }

  return {
    allowed: row.count <= maxRequests,
    remaining,
    resetAt,
    retryAfterSeconds,
  };
}
