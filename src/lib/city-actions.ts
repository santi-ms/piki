"use server";

import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
import { CITY_COOKIE } from "./city";

export async function setCityAction(slug: string) {
  const jar = await cookies();
  jar.set(CITY_COOKIE, slug, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  });
}

// Borra la cookie: al recargar /inicio reaparece el modal de selección.
export async function clearCityAction() {
  const jar = await cookies();
  jar.delete(CITY_COOKIE);
}

export type WaitlistResult = { ok: true } | { error: string };

// Alta en la lista de espera de una ciudad que todavía no abrimos. El grueso de
// la validación vive en la RPC (SECURITY DEFINER), porque la persona no está
// logueada y no hay sesión de la que colgarse.
export async function joinCityWaitlistAction(input: {
  citySlug: string;
  fullName: string;
  phone: string;
  email?: string;
}): Promise<WaitlistResult> {
  // Formulario público y sin login: sin tope alcanza un script para llenar la
  // tabla de basura y arruinar el único número que hace útil a esta lista.
  const limit = await rateLimit("city-waitlist", 5, 3600);
  if (!limit.ok) {
    return { error: "Ya te anotaste varias veces. Probá de nuevo en un rato." };
  }

  const supabase = await createClient();
  // Los tipos generados todavía no incluyen esta RPC.
  const { error } = await supabase.rpc("city_waitlist_signup" as never, {
    p_city_slug: input.citySlug,
    p_full_name: input.fullName,
    p_phone: input.phone,
    p_email: input.email?.trim() || null,
  } as never);

  if (error) return { error: error.message };
  return { ok: true };
}
