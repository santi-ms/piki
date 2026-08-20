"use server";

import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUser } from "./server";

export type SubscribeInput = {
  endpoint: string;
  p256dh: string;
  auth: string;
  userAgent?: string;
};

// Upsert (by endpoint) the calling user's push subscription. Called by the
// client right after `pushManager.subscribe(...)` resolves.
export async function subscribePushAction(input: SubscribeInput) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  if (!input.endpoint || !input.p256dh || !input.auth) {
    return { error: "Datos de suscripción incompletos." };
  }

  // Endpoint is unique. Use upsert so re-subscribing on the same browser
  // refreshes user_id + keys (e.g. shared device, account switch).
  //
  // La escritura va con el cliente admin a propósito: si el endpoint ya está
  // registrado con OTRA cuenta (mismo navegador, cambió el login), el upsert
  // pisa una fila ajena y la RLS de dueño lo rechaza — el dispositivo quedaba
  // sin poder activar notificaciones para siempre. La identidad ya se verificó
  // arriba con getUser(), y tener el endpoint en la mano ES la prueba de que
  // el navegador es de quien lo manda: el dispositivo pasa a ser de la cuenta
  // logueada ahora, que es la semántica que el comentario de arriba promete.
  const { error } = await getAdminClient().from("push_subscriptions").upsert(
    {
      user_id: user.id,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      user_agent: input.userAgent ?? null,
      last_used_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (error) return { error: error.message };
  return { ok: true } as const;
}

export async function unsubscribePushAction(endpoint: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  const { error } = await supabase
    .from("push_subscriptions")
    .delete()
    .eq("endpoint", endpoint)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  return { ok: true } as const;
}

// Register (or refresh) an FCM token for the calling user.
// La llama la app nativa apenas Firebase le entrega el token.
//
// La plataforma llega como parámetro y ya no se escribe "android" fijo: con el
// valor hardcodeado, un iPhone quedaba registrado como Android y no había
// forma de darse cuenta mirando la tabla de que en iOS no se registraba
// ninguno. Justo el dato que hacía falta para notar que las notificaciones de
// iPhone nunca habían funcionado.
export async function registerFcmTokenAction(
  token: string,
  platform: "android" | "ios" = "android",
) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };
  if (!token) return { error: "Token FCM vacío." };

  // Upsert by token so re-installs / token refreshes don't create duplicates.
  // Con el cliente admin por la misma razón que subscribePushAction: si el
  // token quedó registrado con otra cuenta en este mismo teléfono (logout y
  // login de otro usuario), la RLS de dueño rechazaba el upsert y el iPhone
  // mostraba "new row violates row-level security policy" al activar las
  // notificaciones. El token viene de Firebase EN este aparato: es del que
  // está logueado ahora.
  const { error } = await getAdminClient().from("fcm_tokens").upsert(
    {
      user_id: user.id,
      token,
      platform,
      last_used_at: new Date().toISOString(),
    },
    { onConflict: "token" },
  );
  if (error) return { error: error.message };
  return { ok: true } as const;
}

// Send a test push to the current user. Used by the UI's 'Probar' button so
// they can verify the subscription is live before any real event happens.
export async function sendTestPushAction() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  const r = await sendPushToUser(user.id, {
    title: "Piki",
    body: "Listo, las notificaciones funcionan 🎉",
    url: "/",
    tag: "piki-test",
  });
  if (r.sent === 0) {
    return { error: "No tenés dispositivos suscritos." };
  }
  return { ok: true, sent: r.sent } as const;
}
