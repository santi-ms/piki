import "server-only";
import webpush from "web-push";
import { getAdminClient } from "@/lib/supabase/admin";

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
): Promise<{
  sent: number;
  expired: number;
  failed: number;
  debugError?: string;
}> {
  ensureConfigured();
  const admin = getAdminClient();
  const { data: subs, error } = await admin
    .from("push_subscriptions")
    .select("id, endpoint, p256dh, auth")
    .eq("user_id", userId);
  if (error) {
    const detail = JSON.stringify({
      message: error.message,
      code: error.code,
      details: error.details,
      hint: error.hint,
    });
    console.error("push: failed to load subs", detail);
    return { sent: 0, expired: 0, failed: 0, debugError: detail };
  }
  if (!subs || subs.length === 0)
    return {
      sent: 0,
      expired: 0,
      failed: 0,
      debugError: `no subs found for user ${userId}`,
    };

  const body = JSON.stringify(payload);
  const expiredIds: string[] = [];
  let sent = 0;
  let failed = 0;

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

  return { sent, expired: expiredIds.length, failed };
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
