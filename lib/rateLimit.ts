/**
 * Abuse protection for the letter-reading API.
 *
 * Three limits:
 *   - per device: a random ID the browser keeps (header x-yomu-device), default 6 a minute
 *   - per address: a much higher ceiling, default 60 a minute, because in Japan many people can share
 *     one internet address (mobile carriers, university and city-office Wi-Fi)
 *   - site-wide per day (Japan time), default 500 readings: the cap that protects the API bill even if
 *     someone scripts around the other two. Checked just before calling the AI, so rejected requests
 *     don't use it up.
 *
 * Storage: on Vercel and other serverless hosts the app runs as many short-lived copies that don't share
 * memory, so in-memory counters don't work there. When Upstash Redis is configured
 * (UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN, or Vercel's KV_REST_API_URL + KV_REST_API_TOKEN)
 * the counters live there, over its REST API (no extra package). Otherwise, and for a single request if
 * Redis can't be reached, they fall back to this copy's memory, which is fine for one server or local dev.
 *
 * Keys are one-way hashed, so raw IP addresses and device IDs are never stored.
 */
import { createHash } from "node:crypto";
import { todayInJapan } from "./dates";

const MINUTE = 60_000;
const hash = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 16);

/* ---------- shared store: Upstash Redis REST ---------- */
function redisConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

/** INCR each key and set its expiry, in one round trip. Returns the new counts, or null if Redis failed. */
async function redisIncr(keys: { key: string; ttl: number }[]): Promise<number[] | null> {
  const cfg = redisConfig();
  if (!cfg) return null;
  try {
    const res = await fetch(`${cfg.url}/pipeline`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cfg.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(keys.flatMap(({ key, ttl }) => [["INCR", key], ["EXPIRE", key, ttl]])),
      signal: AbortSignal.timeout(1500),
      cache: "no-store"
    });
    if (!res.ok) throw new Error(`redis ${res.status}`);
    const out = (await res.json()) as { result?: unknown; error?: string }[];
    const counts = keys.map((_, i) => out[i * 2]?.result);
    if (!counts.every((n) => typeof n === "number")) throw new Error("redis reply");
    return counts as number[];
  } catch (e) {
    warnOnce("redis", `Yomu rate limit: Upstash Redis unreachable, using this server's memory for now (${(e as Error).message}).`);
    return null;
  }
}

/* ---------- fallback: this server copy's memory ---------- */
const mem = new Map<string, { n: number; until: number }>();
function memIncr(keys: { key: string; ttl: number }[]): number[] {
  const now = Date.now();
  if (mem.size > 20_000) for (const [k, v] of mem) if (v.until <= now) mem.delete(k);
  return keys.map(({ key, ttl }) => {
    const cur = mem.get(key);
    const next = cur && cur.until > now ? { n: cur.n + 1, until: cur.until } : { n: 1, until: now + ttl * 1000 };
    mem.set(key, next);
    return next.n;
  });
}

const warned = new Set<string>();
function warnOnce(id: string, msg: string) {
  if (warned.has(id)) return;
  warned.add(id);
  console.warn(msg);
}

async function incr(keys: { key: string; ttl: number }[]): Promise<number[]> {
  if (!redisConfig() && process.env.VERCEL) {
    warnOnce("noredis", "Yomu rate limit: no Upstash Redis configured. On Vercel each server copy counts separately, so limits are weak. See README > Abuse protection.");
  }
  return (await redisIncr(keys)) ?? memIncr(keys);
}

const num = (v: string | undefined, d: number) => (Number(v) > 0 ? Math.floor(Number(v)) : d);

/**
 * Per-minute limits for one request. Fixed one-minute windows: the count resets at the start of each minute.
 * Returns true if the request may go ahead.
 */
export async function rateLimit(ip: string, device: string | null): Promise<boolean> {
  const perDevice = num(process.env.RATE_LIMIT_PER_MINUTE, 6);
  const perAddress = num(process.env.RATE_LIMIT_PER_ADDRESS_PER_MINUTE, 60);
  const validDevice = device && /^[A-Za-z0-9-]{8,64}$/.test(device) ? device : null;
  const w = Math.floor(Date.now() / MINUTE);
  // No device ID (e.g. storage blocked): fall back to the address with the per-device limit.
  const [addr, dev] = await incr([
    { key: `yomu:rl:ip:${hash(ip)}:${w}`, ttl: 120 },
    { key: `yomu:rl:dev:${hash(validDevice ? `dev:${validDevice}` : `ipdev:${ip}`)}:${w}`, ttl: 120 }
  ]);
  return addr <= perAddress && dev <= perDevice;
}

/**
 * Site-wide daily cap (Japan time). Call just before the AI call; returns true if a reading is allowed.
 * DAILY_READ_LIMIT sets it (default 500). Set it from your budget: a letter costs roughly ¥2–6 (README > Cost).
 */
export async function dailyBudget(): Promise<boolean> {
  const limit = num(process.env.DAILY_READ_LIMIT, 500);
  const [n] = await incr([{ key: `yomu:day:${todayInJapan()}`, ttl: 2 * 24 * 3600 }]);
  return n <= limit;
}

/** For tests only. */
export function _resetMemory() {
  mem.clear();
  warned.clear();
}
