import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { exchangeOAuthCode } from "@/lib/mercadopago";
import { MP_OAUTH_STATE_COOKIE } from "../url/route";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

// MP redirige acá después de que el comercio autoriza la conexión.
// Intercambiamos el código por el access_token y lo guardamos en businesses.
export async function GET(req: NextRequest) {
  const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL!;
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const state = searchParams.get("state"); // "<businessId>.<nonce>", ver oauth/url
  const mpError = searchParams.get("error");

  if (mpError || !code || !state) {
    return NextResponse.redirect(
      `${SITE_URL}/admin?mp=error&reason=${mpError ?? "missing_params"}`,
    );
  }

  const [businessId, nonce] = state.split(".");
  const cookieNonce = req.cookies.get(MP_OAUTH_STATE_COOKIE)?.value;
  // Sin el nonce (o si no coincide con el que guardamos al iniciar el flujo
  // desde este mismo navegador), rechazamos — esto es lo que impide un
  // login-CSRF donde alguien arma este link con SU propio `code` de MP y el
  // businessId de otra persona como `state`.
  if (!businessId || !nonce || !cookieNonce || !safeEqual(nonce, cookieNonce)) {
    const res = NextResponse.redirect(`${SITE_URL}/admin?mp=error&reason=invalid_state`);
    res.cookies.delete(MP_OAUTH_STATE_COOKIE);
    return res;
  }

  // Verificar que el usuario autenticado es el dueño del comercio
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(`${SITE_URL}/iniciar-sesion`);
  }

  const admin = getAdminClient();
  const { data: business } = await admin
    .from("businesses")
    .select("id, slug")
    .eq("id", businessId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!business) {
    return NextResponse.redirect(`${SITE_URL}/admin?mp=error&reason=unauthorized`);
  }

  try {
    const tokens = await exchangeOAuthCode(code);
    const expiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();

    const { error: updateError } = await admin
      .from("businesses")
      .update({
        mp_access_token: tokens.access_token,
        mp_refresh_token: tokens.refresh_token,
        mp_user_id: tokens.user_id,
        mp_token_expires_at: expiresAt,
      })
      .eq("id", businessId);

    if (updateError) {
      console.error("[MP OAuth callback] Error guardando tokens:", updateError);
      return NextResponse.redirect(
        `${SITE_URL}/admin/${business.slug}/configuracion?mp=error`,
      );
    }

    // Recién conectado Mercado Pago el comercio pasa de "Próximamente" a
    // pedible, y eso cambia dónde aparece en el home — que va cacheado.
    revalidateTag(CATALOG_TAGS.businesses, "max");

    const res = NextResponse.redirect(
      `${SITE_URL}/admin/${business.slug}/configuracion?mp=ok`,
    );
    res.cookies.delete(MP_OAUTH_STATE_COOKIE);
    return res;
  } catch (err) {
    console.error("[MP OAuth callback]", err);
    return NextResponse.redirect(
      `${SITE_URL}/admin/${business.slug}/configuracion?mp=error`,
    );
  }
}
