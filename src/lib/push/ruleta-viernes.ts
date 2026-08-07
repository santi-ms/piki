import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "./server";

/**
 * Aviso semanal del giro gratis de los viernes.
 *
 * A quién le llega lo decide `wheel_friday_pending_users` y no esta función:
 * la condición de "todavía no giró esta semana" tiene que ser exactamente la
 * misma que usa `wheel_status` para habilitar el giro, y con dos definiciones
 * paralelas la notificación terminaría avisándole a gente que ya giró.
 *
 * Sólo se le manda a quien tiene la app instalada o el push web activado —
 * son los únicos que pueden recibir algo. El resto se entera con el modal
 * cuando entra (ver RuletaViernesAviso).
 */
export async function notificarRuletaViernes(): Promise<{
  destinatarios: number;
  enviados: number;
}> {
  const admin = getAdminClient();
  const { data, error } = await admin.rpc("wheel_friday_pending_users" as never);
  if (error) throw error;

  const ids = ((data ?? []) as Array<{ user_id: string }>).map((r) => r.user_id);
  if (ids.length === 0) return { destinatarios: 0, enviados: 0 };

  const res = await sendPushToUsers(ids, {
    title: "Es viernes: tenés un giro gratis",
    body: "Girá la ruleta y llevate un descuento o el envío gratis para tu próximo pedido.",
    url: "/ruleta",
    // Sin tag propio, un aviso viejo sin abrir quedaría al lado del nuevo. Con
    // tag fijo el del viernes siguiente reemplaza al anterior.
    tag: "ruleta-viernes",
  });

  return { destinatarios: ids.length, enviados: res?.sent ?? 0 };
}
