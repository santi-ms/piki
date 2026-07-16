import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getOAuthUrl } from "@/lib/mercadopago";

export const MP_OAUTH_STATE_COOKIE = "mp_oauth_state";

// Devuelve la URL de autorización OAuth de MP para que el comercio conecte su cuenta
export async function GET(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const businessId = req.nextUrl.searchParams.get("businessId");
  if (!businessId) {
    return NextResponse.json({ error: "businessId requerido" }, { status: 400 });
  }

  // Verificar que el usuario es dueño del comercio
  const { data: business } = await supabase
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .eq("owner_id", user.id)
    .maybeSingle();

  if (!business) {
    return NextResponse.json({ error: "Comercio no encontrado" }, { status: 404 });
  }

  // Nonce impredecible para el atacante: sin esto, cualquiera puede armar un
  // link directo a /api/mp/oauth/callback con su propio `code` de MP y el
  // businessId de la víctima como `state`, y el callback (que solo chequeaba
  // "¿el usuario logueado es dueño de ese business?") terminaba guardando la
  // cuenta de MP del atacante como cobradora del comercio de la víctima.
  // Guardamos el nonce en una cookie httpOnly atada a este navegador; el
  // callback exige que coincida con el nonce embebido en `state`.
  const nonce = randomBytes(24).toString("hex");
  const state = `${businessId}.${nonce}`;

  const res = NextResponse.redirect(getOAuthUrl(state));
  res.cookies.set(MP_OAUTH_STATE_COOKIE, nonce, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600, // 10 min, tiempo de sobra para completar el login en MP
    path: "/api/mp/oauth",
  });
  return res;
}
