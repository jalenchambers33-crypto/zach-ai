// In-memory sliding window per IP. One process only; behind several instances, swap for Redis/Upstash.
const hits = new Map<string, number[]>();

export function rateLimit(ip: string, limit: number, windowMs = 60 * 60 * 1000, now = Date.now()): boolean {
  const list = (hits.get(ip) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) { hits.set(ip, list); return false; }
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 10000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k);
  return true;
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
