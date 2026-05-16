import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

// Extracts the best-available IP from the request. Vercel populates
// x-forwarded-for (first hop is the client). If missing — local dev — we
// fall back to a static key so rate limiting still applies (per-process).
async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip") ?? "unknown-ip";
}

export type RateLimitResult =
  | { ok: true }
  | { ok: false; retryAfterSeconds: number };

// Checks the rate limit for the given scope (e.g. 'login', 'signup',
// 'forgot-password'). Combines IP + scope + extra (email/phone) into a key.
// Returns ok or retryAfterSeconds estimate.
export async function rateLimit(
  scope: string,
  max: number,
  windowSeconds: number,
  extra?: string,
): Promise<RateLimitResult> {
  const ip = await getClientIp();
  const key = `${scope}:${ip}${extra ? `:${extra.toLowerCase()}` : ""}`;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });

  if (error) {
    console.error("rate-limit check failed", error);
    // En producción: fail closed para que un atacante haciendo DDoS al
    // RPC no bypase el rate limit. En dev: passthrough (mejor DX).
    if (process.env.NODE_ENV === "production") {
      return { ok: false, retryAfterSeconds: windowSeconds };
    }
    return { ok: true };
  }
  if (data === false) {
    return { ok: false, retryAfterSeconds: windowSeconds };
  }
  return { ok: true };
}
