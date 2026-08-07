import { NextRequest, NextResponse } from "next/server";
import { verificarCron } from "@/lib/cron/verify";
import { notificarRuletaViernes } from "@/lib/push/ruleta-viernes";

/**
 * Aviso del giro gratis de los viernes. Lo dispara pg_cron una vez por semana
 * (ver migración 115), por la misma razón que el barrido de pedidos: mandar
 * push necesita web-push y FCM, y ninguna de las dos se puede llamar desde
 * adentro de Postgres.
 *
 * POST a propósito, igual que /api/cron/stale-orders: los Route Handlers no
 * cachean POST bajo ninguna circunstancia, así que no hay forma de que una
 * respuesta vieja quede servida desde el edge y el aviso deje de salir en
 * silencio.
 *
 * El día no se verifica acá. pg_cron sólo lo dispara los viernes, y la lista
 * de destinatarios ya excluye a quien giró esta semana; agregar un chequeo de
 * fecha propio sería una tercera definición de "es viernes" para mantener en
 * sincronía con las otras dos.
 */
export const maxDuration = 60;

const SECRET_KEY = "ruleta_viernes_secret";

export async function POST(req: NextRequest) {
  const auth = await verificarCron(req, SECRET_KEY);
  if (auth === "not_configured") {
    return NextResponse.json({ error: "not_configured" }, { status: 503 });
  }
  if (auth === "unauthorized") {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  try {
    const result = await notificarRuletaViernes();
    // Corre una vez por semana, así que el log siempre sirve para saber si
    // salió y a cuántos les llegó.
    console.log("[cron/ruleta-viernes]", result);
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[cron/ruleta-viernes] falló el aviso", err);
    return NextResponse.json({ error: "notify_failed" }, { status: 500 });
  }
}
