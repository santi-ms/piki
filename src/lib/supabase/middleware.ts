import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "./types";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  try {
    await supabase.auth.getUser();
  } catch (err) {
    // Si Supabase Auth no responde (outage, timeout), no dejamos que se
    // caiga el middleware entero para toda la app — seguimos sin refrescar
    // la cookie de sesión en este request. El gating real de rutas
    // protegidas ocurre downstream en los layouts vía getCurrentUser(),
    // que ante una sesión inválida redirige de forma segura.
    console.error("[middleware] Error refrescando sesión:", err);
  }
  return supabaseResponse;
}
