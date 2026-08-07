import "server-only";
import { timingSafeEqual } from "crypto";
import { getAdminClient } from "@/lib/supabase/admin";

/**
 * Autenticación compartida de los endpoints que dispara pg_cron.
 *
 * El secreto no vive en una env var sino en `piki_cron_config`, que sólo lee
 * `service_role` (RLS prendida, cero policies). Postgres lo lee para firmar el
 * request y la app para verificarlo, así que rotarlo es un UPDATE y no un
 * redeploy. `CRON_SECRET` sigue funcionando como override para probar a mano.
 */
export type ResultadoCron = "ok" | "unauthorized" | "not_configured";

const TTL_MS = 5 * 60_000;
const cache = new Map<string, { value: string; expires: number }>();

async function secretoEsperado(key: string): Promise<string | null> {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET;
  const guardado = cache.get(key);
  if (guardado && guardado.expires > Date.now()) return guardado.value;

  const { data, error } = await getAdminClient()
    .from("piki_cron_config")
    .select("value")
    .eq("key", key)
    .maybeSingle();
  if (error || !data?.value) {
    console.error(
      `[cron] no se pudo leer el secreto ${key}:`,
      error?.message ?? "sin fila",
    );
    return null;
  }
  cache.set(key, { value: data.value, expires: Date.now() + TTL_MS });
  return data.value;
}

function coincide(token: string, secret: string): boolean {
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  // timingSafeEqual explota si difieren los largos, así que el chequeo de
  // largo va antes y el de contenido en tiempo constante después.
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function verificarCron(
  req: Request,
  key: string,
): Promise<ResultadoCron> {
  const secret = await secretoEsperado(key);
  if (!secret) return "not_configured";
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  return coincide(token, secret) ? "ok" : "unauthorized";
}
