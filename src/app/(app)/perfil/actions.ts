"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { sendEmail } from "@/lib/email/send";
import { errorLegible } from "@/lib/errores-legibles";

// Google Play exige una vía de solicitud de borrado de cuenta accesible
// dentro de la app. No borramos nada acá mismo (hay pedidos, facturación y
// liquidaciones de por medio, igual que aclara la Política de Privacidad) —
// registramos la solicitud y la mandamos por el mismo canal de soporte que
// ya usa el resto de la app, para que quede en la bandeja de admin-piki.
export async function requestAccountDeletionAction(): Promise<
  { ok: true; requestedAt: string } | { error: string }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  const { data: profile } = await supabase
    .from("profiles")
    .select("deletion_requested_at, full_name")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.deletion_requested_at) {
    return { ok: true, requestedAt: profile.deletion_requested_at };
  }

  // 3 solicitudes por usuario cada 10 minutos — de sobra para uso legítimo.
  const rl = await rateLimit("delete-account", 3, 600, user.id);
  if (!rl.ok) {
    return {
      error: "Ya recibimos tu solicitud. Si no tenés novedades, escribinos a soporte.",
    };
  }

  const now = new Date().toISOString();
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ deletion_requested_at: now })
    .eq("id", user.id);
  if (updateError) {
    return { error: "No pudimos registrar la solicitud. Probá de nuevo." };
  }

  // Mismo canal que "¿Necesitás ayuda?" — así el pedido cae directo en la
  // bandeja de soporte del admin, sin necesidad de una pantalla nueva.
  try {
    const { data: convId } = await supabase.rpc("get_or_create_support_chat");
    if (convId) {
      await supabase.from("chat_messages").insert({
        conversation_id: convId as string,
        sender_id: user.id,
        content:
          "Solicito la eliminación de mi cuenta y mis datos personales, según la Política de Privacidad.",
      });
    }
  } catch (err) {
    console.error("[delete-account] No se pudo notificar por chat:", err);
  }

  if (user.email) {
    try {
      await sendEmail({
        to: user.email,
        subject: "Recibimos tu solicitud de eliminación de cuenta",
        html: `<p>Hola${profile?.full_name ? ` ${profile.full_name}` : ""},</p>
<p>Recibimos tu pedido de eliminar tu cuenta de Piki y tus datos personales. Nuestro equipo lo procesa en los próximos días hábiles (hasta 30 días, según nuestra <a href="https://piki.ar/legales/privacidad">Política de Privacidad</a>).</p>
<p>Si tenés pedidos en curso o saldos pendientes, te contactamos antes de completar el borrado.</p>
<p>Si no fuiste vos quien pidió esto, respondé este email cuanto antes.</p>`,
      });
    } catch (err) {
      console.error("[delete-account] No se pudo enviar el email de confirmación:", err);
    }
  }

  return { ok: true, requestedAt: now };
}

/**
 * Canjea el código que le pasó el dueño de un comercio y suma a la persona a
 * ese equipo.
 *
 * Toda la validación —que exista, que no esté usado, que no haya vencido, el
 * límite de intentos— vive en `canjear_codigo_equipo`. Repetirla acá sería
 * tener dos verdades: la de la base es la que manda porque es la única que un
 * cliente no puede saltear (la RPC se puede llamar derecho por PostgREST, sin
 * pasar nunca por esta acción).
 *
 * Por eso la función DEVUELVE el error en vez de lanzarlo, y acá se lee `ok`:
 * un `raise exception` revierte la transacción entera, y con ella el conteo de
 * intentos que el propio freno acababa de anotar. Cada código equivocado
 * borraba su propia cuenta y el freno no frenaba nada.
 */
export async function canjearCodigoEquipoAction(code: string) {
  const limpio = code.trim().toUpperCase();
  if (limpio.length < 6) {
    return { error: "El código tiene 6 caracteres." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("canjear_codigo_equipo", {
    p_code: limpio,
  });
  if (error) return { error: errorLegible(error, "perfil:codigo-equipo") };

  const fila = Array.isArray(data) ? data[0] : data;
  if (!fila) return { error: "No pudimos sumarte. Probá de nuevo." };
  if (!fila.ok) {
    return { error: fila.mensaje ?? "No pudimos sumarte. Probá de nuevo." };
  }

  revalidatePath("/admin");
  revalidatePath("/perfil");
  return { ok: true as const, nombre: fila.business_name ?? "tu comercio" };
}
