import "server-only";
import webpush from "web-push";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendFcmToUser as _sendFcmToUser } from "./fcm";

export type PushPayload = {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  // Per-notification override. Defaults to false so old toasts get replaced
  // by newer ones with the same tag.
  requireInteraction?: boolean;
};

let configured = false;
function ensureConfigured() {
  if (configured) return;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT ?? "mailto:hola@piki.ar";
  if (!pub || !priv) {
    throw new Error(
      "Missing NEXT_PUBLIC_VAPID_PUBLIC_KEY or VAPID_PRIVATE_KEY env var.",
    );
  }
  webpush.setVapidDetails(subject, pub, priv);
  configured = true;
}

// Send a push notification to every device subscribed for a given user.
// Returns counts so callers (or logs) can see how many landed.
// Failures with status 404 / 410 are 'gone' subscriptions — we drop them.
export async function sendPushToUser(
  userId: string,
  payload: PushPayload,
): Promise<{ sent: number; expired: number; failed: number }> {
  ensureConfigured();
  const admin = getAdminClient();
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    console.error("push: failed to load subs", {
      message: error.message,
      code: error.code,
      hint: error.hint,
    });
  }

  // FCM (app nativa) es independiente de las subscripciones de web-push —
  // antes este método cortaba acá si el usuario no tenía ninguna, salteando el
  // envío por FCM para cuentas que solo usan la app nativa (que nunca tienen
  // fila en push_subscriptions).
  //
  // El await no es opcional: sin él la promesa quedaba pendiente y la línea de
  // abajo retornaba de inmediato para todo usuario de la app nativa. En Vercel
  // el lambda se congela al responder, así que el envío a FCM moría a mitad de
  // camino y la notificación no llegaba nunca.
  // El resultado se suma al total: antes se descartaba y la función devolvía
  // "0 enviados" para todo usuario de la app nativa (que no tiene fila en
  // push_subscriptions). El envío salía igual, pero quien preguntaba cuántas
  // se mandaron recibía cero — y el botón "Probar envío" traduce ese cero a
  // "No tenés dispositivos suscritos", o sea un error rojo encima de una
  // notificación que sí había llegado. La línea del corte temprano es de mayo,
  // anterior a que existiera FCM en el proyecto.
  const fcm = await _sendFcmToUser(userId, payload).catch((err) => {
    console.error("[push] FCM side-channel failed", err);
    return { sent: 0, expired: 0, failed: 0 };
  });

  if (!subs || subs.length === 0) return fcm;

  const body = JSON.stringify(payload);
  const expiredIds: string[] = [];
  // Arrancan con lo que ya mandó FCM: un usuario puede tener la app nativa y
  // además el navegador suscripto, y los dos cuentan como entregas.
  let sent = fcm.sent;
  let failed = fcm.failed;

  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: s.endpoint,
            keys: { p256dh: s.p256dh, auth: s.auth },
          },
          body,
        );
        sent += 1;
      } catch (err: unknown) {
        const status =
          err && typeof err === "object" && "statusCode" in err
            ? Number((err as { statusCode: unknown }).statusCode)
            : 0;
        if (status === 404 || status === 410) {
          expiredIds.push(s.id);
        } else {
          failed += 1;
          console.error("push: send failed", { endpoint: s.endpoint, err });
        }
      }
    }),
  );

  if (expiredIds.length) {
    await admin.from("push_subscriptions").delete().in("id", expiredIds);
  }

  // Touch last_used_at on remaining ones so we can clean stale records later.
  const liveIds = subs
    .filter((s) => !expiredIds.includes(s.id))
    .map((s) => s.id);
  if (liveIds.length) {
    await admin
      .from("push_subscriptions")
      .update({ last_used_at: new Date().toISOString() })
      .in("id", liveIds);
  }

  return { sent, expired: expiredIds.length + fcm.expired, failed };
}

// Convenience: send the same payload to many users (e.g. all active riders).
export async function sendPushToUsers(
  userIds: string[],
  payload: PushPayload,
) {
  if (userIds.length === 0) return { sent: 0, expired: 0, failed: 0 };
  const totals = { sent: 0, expired: 0, failed: 0 };
  await Promise.all(
    userIds.map(async (id) => {
      const r = await sendPushToUser(id, payload);
      totals.sent += r.sent;
      totals.expired += r.expired;
      totals.failed += r.failed;
    }),
  );
  return totals;
}
