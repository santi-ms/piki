"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { comercioSiSoyDueno } from "@/lib/owner-queries";
import { errorLegible } from "@/lib/errores-legibles";

export type PremioInput = {
  nombre: string;
  descripcion?: string;
  puntos: number;
  tipo: "descuento" | "envio_gratis";
  valor?: number | null;
  minOrderAmount?: number | null;
  stock?: number | null;
};

/**
 * Los premios los carga el dueño, no el empleado: el premio sale del bolsillo
 * del comercio, y esa es una decisión de plata como los precios.
 *
 * La RLS de loyalty_rewards ya limita a puede_operar_comercio, que incluye al
 * empleado. Este chequeo es el que agrega la distinción dueño/empleado, igual
 * que el resto de las pantallas de plata del panel.
 */
export async function crearPremioAction(slug: string, input: PremioInput) {
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "No tenés permiso para cargar premios." };

  const nombre = input.nombre.trim();
  if (nombre.length < 3) return { error: "Poné un nombre más descriptivo." };
  if (nombre.length > 60) return { error: "El nombre es muy largo." };
  if (!Number.isFinite(input.puntos) || input.puntos < 1) {
    return { error: "Poné cuántos puntos cuesta." };
  }
  if (input.tipo === "descuento") {
    if (!input.valor || input.valor <= 0) {
      return { error: "Poné de cuánto es el descuento." };
    }
    // El descuento lo paga el comercio. Un premio de $50.000 cargado por error
    // se canjea antes de que nadie lo mire.
    if (input.valor > 50_000) {
      return { error: "El descuento no puede pasar de $50.000." };
    }
  }
  if (input.stock !== null && input.stock !== undefined && input.stock < 0) {
    return { error: "El stock no puede ser negativo." };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("loyalty_rewards").insert({
    business_id: business.id,
    nombre,
    descripcion: input.descripcion?.trim() || null,
    puntos: Math.round(input.puntos),
    tipo: input.tipo,
    valor: input.tipo === "descuento" ? input.valor : null,
    min_order_amount: input.minOrderAmount ?? null,
    stock: input.stock ?? null,
  });
  if (error) return { error: errorLegible(error, "premios:crear") };

  revalidatePath(`/admin/${slug}/promociones`);
  revalidatePath("/puntos");
  return { ok: true as const };
}

export async function togglePremioAction(
  slug: string,
  premioId: string,
  activo: boolean,
) {
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "No tenés permiso." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("loyalty_rewards")
    .update({ is_active: activo })
    .eq("id", premioId)
    .eq("business_id", business.id);
  if (error) return { error: errorLegible(error, "premios:toggle") };

  revalidatePath(`/admin/${slug}/promociones`);
  revalidatePath("/puntos");
  return { ok: true as const };
}

/**
 * Borrar y no desactivar sólo cuando nadie lo canjeó todavía. Un premio ya
 * canjeado tiene cupones colgando de él: borrarlo dejaría a alguien con un
 * premio que no se sabe de dónde salió.
 */
export async function borrarPremioAction(slug: string, premioId: string) {
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "No tenés permiso." };

  const supabase = await createClient();
  const { count } = await supabase
    .from("loyalty_redemptions")
    .select("id", { count: "exact", head: true })
    .eq("reward_id", premioId);

  if ((count ?? 0) > 0) {
    return {
      error:
        "Ya lo canjeó alguien, así que no se puede borrar. Apagalo y deja de aparecer.",
    };
  }

  // count exacto: sin esto, un borrado que la RLS frena vuelve como éxito.
  const { error, count: borrados } = await supabase
    .from("loyalty_rewards")
    .delete({ count: "exact" })
    .eq("id", premioId)
    .eq("business_id", business.id);
  if (error) return { error: errorLegible(error, "premios:borrar") };
  if (!borrados) return { error: "No encontramos ese premio." };

  revalidatePath(`/admin/${slug}/promociones`);
  revalidatePath("/puntos");
  return { ok: true as const };
}
