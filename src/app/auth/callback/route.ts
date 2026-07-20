import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNext(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  // Solo paths relativos. Bloquea protocol-relative ('//evil.com') y
  // backslash que Chrome normaliza a '/' ('/\\evil.com').
  if (!/^\/[^/\\]/.test(raw)) return fallback;
  return raw;
}

// Canonical origin para redirigir — siempre sin www para que coincida con
// el dominio donde Supabase setea las cookies de sesión.
const SITE_ORIGIN = process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar";

export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(
      `${SITE_ORIGIN}/iniciar-sesion?error=missing_code`,
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error) {
      return NextResponse.redirect(
        `${SITE_ORIGIN}/iniciar-sesion?error=${encodeURIComponent(error.message)}`,
      );
    }

    // Honour an explicit ?next= (deep link), else send to the role's home.
    let target = safeNext(rawNext, "");
    if (!target && data.user) {
      // Solo app_metadata (custom_access_token hook) o profiles. Nunca
      // user_metadata — user-controlled.
      const appMetaRole = (
        data.user.app_metadata as Record<string, unknown> | undefined
      )?.role as string | undefined;
      let role: string | undefined = appMetaRole;
      if (!role) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();
        role = prof?.role ?? undefined;
      }
      if (role === "admin") target = "/admin-piki";
      else if (role === "business") target = "/admin";
      else if (role === "rider") target = "/rider";
      else target = "/inicio";
    }
    if (!target) target = "/inicio";

    return NextResponse.redirect(`${SITE_ORIGIN}${target}`);
  } catch (err) {
    console.error("[auth/callback] unexpected error:", err);
    return NextResponse.redirect(
      `${SITE_ORIGIN}/iniciar-sesion?error=callback_error`,
    );
  }
}
