import { createClient } from "@/lib/supabase/server";

/**
 * ¿Vale la pena invitar a este usuario a instalar la app de Android?
 *
 * Dos condiciones, y las dos existen para que la invitación no moleste:
 *
 * 1. Que tenga Gmail. Mientras dure la prueba cerrada, la ficha de Play sólo
 *    abre para los correos cargados como verificadores, y esa lista se armó
 *    con los Gmail de `auth.users`. A cualquier otro dominio la ficha le
 *    responde "no se encontró la app". Cuando la app salga a producción esta
 *    condición se puede borrar.
 *
 * 2. Que no la tenga ya instalada. El token de FCM lo registra únicamente la
 *    app nativa — el navegador guarda su suscripción en `push_subscriptions` —
 *    así que si hay token, ya la bajó. Sin este chequeo, quien tiene la app y
 *    además entra alguna vez por el navegador veía un cartel ofreciéndole algo
 *    que ya tiene.
 *
 * Ante cualquier error devuelve false: perder una invitación es más barato que
 * romper el layout de toda la app.
 */
export async function shouldInviteToAndroidApp(
  user: { id: string; email?: string | null } | null | undefined,
): Promise<boolean> {
  if (!user?.email?.toLowerCase().endsWith("@gmail.com")) return false;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("fcm_tokens")
      .select("id")
      .eq("user_id", user.id)
      .eq("platform", "android")
      .limit(1);
    return !data?.length;
  } catch {
    return false;
  }
}
