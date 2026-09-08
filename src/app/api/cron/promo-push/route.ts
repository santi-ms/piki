import { NextRequest, NextResponse } from "next/server";
import { verificarCron } from "@/lib/cron/verify";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendPushToUsers } from "@/lib/push/server";

/**
 * Push promocional a los usuarios con la app instalada. Nació para avisar un
 * envío gratis puntual sin deploy de por medio: se dispara con un http_post
 * desde la base (mismo mecanismo que la ruleta de los viernes) o con curl,
 * pasando título y texto en el body.
 *
 * Reusa la clave de la ruleta en piki_cron_config a propósito: es el canal
 * cron-→-app que ya existe y que Vercel ya sabe verificar. Un secreto nuevo
 * sería una segunda cosa que rotar sin ninguna frontera de seguridad nueva.
 *
 * `platform` acota a "ios" / "android"; sin él va a todos los que tengan la
 * app. Manda por usuario (no por token), así que alguien con la app en dos
 * dispositivos lo recibe en ambos — es el mismo comportamiento que el resto
 * de los avisos de Piki.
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

  let body: {
    title?: string;
    message?: string;
    url?: string;
    platform?: string;
    tag?: string;
    user_ids?: string[];
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "bad_json" }, { status: 400 });
  }
  if (!body.title || !body.message) {
    return NextResponse.json({ error: "title_y_message_requeridos" }, { status: 400 });
  }

  const admin = getAdminClient();
  let ids: string[];

  if (body.user_ids?.length) {
    // Envío dirigido: la campaña de reactivación no le habla a todos, le habla
    // a los que se fueron. Sin esto había que elegir entre no avisarles o
    // despertar a los 219 que tienen la app.
    //
    // Va por usuario y no por token a propósito: sendPushToUsers también mira
    // push_subscriptions, así que alcanza a quien usa Piki desde el navegador
    // y nunca aparecería en fcm_tokens.
    if (body.user_ids.length > 500) {
      return NextResponse.json({ error: "demasiados_user_ids" }, { status: 400 });
    }
    ids = [...new Set(body.user_ids)];
  } else {
    let q = admin.from("fcm_tokens").select("user_id");
    if (body.platform === "ios" || body.platform === "android") {
      q = q.eq("platform", body.platform);
    }
    const { data, error } = await q;
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    ids = [...new Set((data ?? []).map((r) => r.user_id as string))];
  }
  const res = await sendPushToUsers(ids, {
    title: body.title,
    body: body.message,
    url: body.url ?? "/inicio",
    // Tag fijo por defecto: dos promos el mismo día se reemplazan en la
    // bandeja en vez de apilarse.
    tag: body.tag ?? "promo",
  });

  console.log("[cron/promo-push]", { destinatarios: ids.length, ...res });
  return NextResponse.json({ ok: true, destinatarios: ids.length, ...res });
}
