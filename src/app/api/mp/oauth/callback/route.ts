import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { exchangeOAuthCode } from "@/lib/mercadopago";

// MP redirige acá después de que el comercio autoriza la conexión.
// Intercambiamos el código por el access_token y lo guardamos en businesses.
export async function GET(req: NextRequest) {
  const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL!;
  const { searchParams } = req.nextUrl;
  const code = searchParams.get("code");
  const businessId = searchParams.get("state"); // lo mandamos nosotros en la URL de auth
  const mpError = searchParams.get("error");

  if (mpError || !code || !businessId) {
    return NextResponse.redirect(
      `${SITE_URL}/admin?mp=error&reason=${mpError ?? "missing_params"}`,
    );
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

    return NextResponse.redirect(
      `${SITE_URL}/admin/${business.slug}/configuracion?mp=ok`,
    );
  } catch (err) {
    console.error("[MP OAuth callback]", err);
    return NextResponse.redirect(
      `${SITE_URL}/admin/${business.slug}/configuracion?mp=error`,
    );
  }
}
