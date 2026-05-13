import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

function safeNext(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//")) return fallback;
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
  if (!target) {
    const role = (data.user?.app_metadata as Record<string, unknown> | undefined)
      ?.role;
    if (role === "business" || role === "admin") target = "/admin";
    else if (role === "rider") target = "/rider";
    else target = "/inicio";
  }

  return NextResponse.redirect(`${origin}${target}`);
}
