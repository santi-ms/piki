import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNext(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  // Solo paths relativos. Bloquea protocol-relative ('//evil.com') y
  // backslash que Chrome normaliza a '/' ('/\\evil.com').
  if (!/^\/[^/\\]/.test(raw)) return fallback;
  return raw;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const rawNext = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${origin}/iniciar-sesion?error=missing_code`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(
      `${origin}/iniciar-sesion?error=${encodeURIComponent(error.message)}`,
    );
  }

  // Honour an explicit ?next= (deep link), else send to the role's home.
  let target = safeNext(rawNext, "");
  if (!target && data.user) {
    const appMetaRole = (
      data.user.app_metadata as Record<string, unknown> | undefined
    )?.role;
    const userMetaRole = (
      data.user.user_metadata as Record<string, unknown> | undefined
    )?.role;
    let role: string | undefined =
      (appMetaRole as string | undefined) ??
      (userMetaRole as string | undefined);
    if (!role) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", data.user.id)
        .maybeSingle();
      role = prof?.role ?? undefined;
    }
    if (role === "business" || role === "admin") target = "/admin";
    else if (role === "rider") target = "/rider";
    else target = "/inicio";
  }
  if (!target) target = "/inicio";

  return NextResponse.redirect(`${origin}${target}`);
}
