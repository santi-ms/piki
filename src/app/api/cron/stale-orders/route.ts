import { NextRequest, NextResponse } from "next/server";
import { verificarCron } from "@/lib/cron/verify";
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
 * La verificación del secreto vive en @/lib/cron/verify, compartida con el
 * resto de los endpoints de cron.
 */

// Máximo de Vercel en el plan Hobby. El barrido es proporcional a la cantidad
// de pedidos trabados, que en la práctica son 0 o 1 por corrida.
export const maxDuration = 60;

const SECRET_KEY = "stale_orders_secret";

export async function POST(req: NextRequest) {
  const auth = await verificarCron(req, SECRET_KEY);
  if (auth === "not_configured") {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  if (auth === "unauthorized") {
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
