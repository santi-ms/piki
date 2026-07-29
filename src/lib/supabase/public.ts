import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// Cliente anónimo SIN cookies, para las lecturas públicas del catálogo.
//
// El cliente de server.ts llama a cookies() adentro, y Next no permite tocar
// cookies/headers dentro de una función cacheada — eso es lo que impedía
// cachear el catálogo. Los datos que se leen con este cliente (comercios
// activos, categorías, ciudades) son idénticos para todo el mundo, con sesión
// o sin ella, así que no hace falta saber quién pregunta: salen por las mismas
// policies de RLS de `anon` que cuando alguien entra sin loguearse.
//
// Ojo: NO usar esto para nada que dependa del usuario (direcciones, favoritos,
// pedidos). Para eso está createClient() de server.ts, que sí lleva la sesión.
let cached: ReturnType<typeof createSupabaseClient<Database>> | null = null;

export function getPublicClient() {
  if (cached) return cached;
  cached = createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return cached;
}
