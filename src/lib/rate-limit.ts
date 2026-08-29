import "server-only";
import { headers } from "next/headers";
import { getAdminClient } from "@/lib/supabase/admin";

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

  // Service role y no el cliente con sesión: así el EXECUTE sobre
  // check_rate_limit se puede revocar a anon/authenticated. Mientras estaba
  // abierto, cualquiera podía llamar la RPC directo y reiniciar su propio
  // contador — las claves son `<scope>:<ip>[:<extra>]`, derivables sin esfuerzo.
  //
  // Los límites reales están fijos por scope dentro de la función (migración
  // 102): eran justamente lo que el llamador podía manipular cuando la RPC
  // estaba abierta a authenticated.
  //
  // `max` y `windowSeconds` ya NO se ignoran: para un scope que no esté en esa
  // tabla, valen los de acá. Antes caían a un 5/300 fijo que nadie eligió, y
  // había tres scopes fuera de la lista. El peor era "places": pide 60
  // búsquedas cada 5 minutos y corría a 5, así que a quien está cargando su
  // dirección se le cortaba el autocompletado al quinto tipeo. Los tres ya
  // entraron a la tabla, pero el default dejó de mentir para el próximo.
  const supabase = getAdminClient();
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
