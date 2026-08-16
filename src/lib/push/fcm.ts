import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";

// ─── Firebase Admin initialisation ───────────────────────────────────────────
// We lazy-init once per server process so we don't pay the setup cost on every
// request.  The service-account JSON lives in FIREBASE_SERVICE_ACCOUNT_JSON.

import {
  initializeApp,
  cert,
  getApps,
  type App,
} from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

let _app: App | null = null;

function getFirebaseApp(): App {
  if (_app) return _app;
  const existing = getApps();
  if (existing.length > 0) {
    _app = existing[0];
    return _app;
  }
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error(
      "FIREBASE_SERVICE_ACCOUNT_JSON env var is missing. " +
        "Download it from Firebase console → Project settings → Service accounts.",
    );
  }
  _app = initializeApp({ credential: cert(JSON.parse(raw)) }, "piki");
  return _app;
}

// ─── Types ────────────────────────────────────────────────────────────────────

export type FcmPayload = {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  requireInteraction?: boolean;
};

// ─── Send helpers ─────────────────────────────────────────────────────────────

/**
 * Send an FCM push to every registered device for a given user, Android and
 * iPhone por igual — no filtra por plataforma. Decía "Android" porque hasta el
 * 15/08/2026 no había un solo token de iOS: la clave de API de iOS estaba
 * restringida a Places y Firebase Installations respondía 403, así que el
 * iPhone nunca llegaba a registrarse.
 *
 * Expired / invalid tokens are cleaned up automatically.
 * Returns counts (sent / expired / failed) so callers can log them.
 */
export async function sendFcmToUser(
  userId: string,
  payload: FcmPayload,
): Promise<{ sent: number; expired: number; failed: number }> {
  const totals = { sent: 0, expired: 0, failed: 0 };
  try {
    const supabase = getAdminClient();
    const { data: rows, error } = await supabase
      .from("fcm_tokens")
      .select("id, token")
      .eq("user_id", userId);

    if (error || !rows || rows.length === 0) return totals;

    const messaging = getMessaging(getFirebaseApp());
    const expiredIds: string[] = [];

    await Promise.all(
      rows.map(async ({ id, token }) => {
        try {
          await messaging.send({
            token,
            notification: {
              title: payload.title,
              body: payload.body ?? "",
            },
            data: {
              url: payload.url ?? "/",
              tag: payload.tag ?? "",
            },
            android: {
              priority: "high",
              notification: {
                sound: "default",
                // channelId must match the channel created in the Android project.
                channelId: "piki-orders",
                tag: payload.tag,
              },
            },
            // Sin este bloque iOS entrega la notificación en silencio: no suena
            // ni vibra, y el usuario se entera recién cuando abre el teléfono.
            // El equivalente de Android estaba desde el principio; el de Apple
            // nunca se agregó, así que las push de iPhone llegaron mudas desde
            // que existe la app.
            apns: {
              headers: {
                // Entrega inmediata. Con prioridad menor iOS puede agrupar el
                // envío y demorarlo, y acá el contenido es un pedido en curso.
                "apns-priority": "10",
              },
              payload: {
                aps: {
                  sound: "default",
                  // Agrupa las notificaciones del mismo pedido en un solo hilo,
                  // igual que el `tag` de Android.
                  "thread-id": payload.tag,
                },
              },
            },
          });
          totals.sent += 1;
        } catch (err: unknown) {
          const code =
            err &&
            typeof err === "object" &&
            "errorInfo" in err &&
            typeof (err as { errorInfo?: { code?: string } }).errorInfo === "object"
              ? (err as { errorInfo: { code: string } }).errorInfo.code
              : "";
          if (
            code === "messaging/registration-token-not-registered" ||
            code === "messaging/invalid-registration-token"
          ) {
            expiredIds.push(id);
            totals.expired += 1;
          } else {
            totals.failed += 1;
            console.error("[fcm] send failed", { token, err });
          }
        }
      }),
    );

    if (expiredIds.length > 0) {
      await supabase.from("fcm_tokens").delete().in("id", expiredIds);
    }

    // Touch last_used_at on still-live tokens.
    const liveIds = rows
      .filter((r) => !expiredIds.includes(r.id))
      .map((r) => r.id);
    if (liveIds.length > 0) {
      await supabase
        .from("fcm_tokens")
        .update({ last_used_at: new Date().toISOString() })
        .in("id", liveIds);
    }
  } catch (err) {
    console.error("[fcm] sendFcmToUser unexpected error", err);
  }
  return totals;
}
