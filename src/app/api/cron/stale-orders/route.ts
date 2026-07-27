import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { getAdminClient } from "@/lib/supabase/admin";
import { sweepStaleOrders } from "@/lib/orders/stale-sweep";

/**
 * Barrido de pedidos trabados. Lo dispara pg_cron cada minuto (vía pg_net,
 * ver migración 90) porque la lógica necesita Mercado Pago y push, y ninguna
 * de las dos cosas se puede llamar desde adentro de Postgres.
 *
 * Es POST a propósito: los Route Handlers no cachean POST bajo ninguna
 * circunstancia, así que no hay forma de que una respuesta vieja quede
 * servida desde el edge y el barrido deje de correr en silencio.
 *
 * El secreto compartido no vive en una env var: vive en `piki_cron_config`,
 * que sólo lee `service_role` (RLS prendida, cero policies). Postgres lo lee
 * para firmar el request y la app lo lee para verificarlo, así que rotarlo
 * es un UPDATE y no un redeploy. `CRON_SECRET` sigue funcionando como
 * override para probar a mano.
 */

// Máximo de Vercel en el plan Hobby. El barrido es proporcional a la cantidad
// de pedidos trabados, que en la práctica son 0 o 1 por corrida.
export const maxDuration = 60;

const SECRET_KEY = "stale_orders_secret";
const SECRET_TTL_MS = 5 * 60_000;
let cachedSecret: { value: string; expires: number } | null = null;

async function expectedSecret(): Promise<string | null> {
  if (process.env.CRON_SECRET) return process.env.CRON_SECRET;
  if (cachedSecret && cachedSecret.expires > Date.now()) {
    return cachedSecret.value;
  }
  const { data, error } = await getAdminClient()
    .from("piki_cron_config")
    .select("value")
    .eq("key", SECRET_KEY)
    .maybeSingle();
  if (error || !data?.value) {
    console.error(
      "[cron/stale-orders] no se pudo leer el secreto:",
      error?.message ?? "sin fila",
    );
    return null;
  }
  cachedSecret = { value: data.value, expires: Date.now() + SECRET_TTL_MS };
  return data.value;
}

function matches(token: string, secret: string): boolean {
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  // timingSafeEqual explota si difieren los largos, así que el chequeo de
  // largo va antes y el de contenido en tiempo constante después.
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(req: NextRequest) {
  const secret = await expectedSecret();
  if (!secret) {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }

  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!matches(token, secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await sweepStaleOrders();
    // Sólo logueamos cuando algo pasó: corre 1.440 veces por día y casi
    // siempre no encuentra nada.
    const touched = Object.values(result).some((n) => n > 0);
    if (touched) console.log("[cron/stale-orders]", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron/stale-orders] falló el barrido", err);
    return NextResponse.json({ error: "sweep_failed" }, { status: 500 });
  }
}
