"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { errorLegible } from "@/lib/errores-legibles";

// Las tres acciones del equipo corren con la sesión del usuario, no con
// service-role: quien decide si puede es la RLS de business_staff y las
// funciones de la base, que exigen ser dueño. Acá no se re-implementa el
// permiso — se traduce el error a algo que se entienda.

export async function crearCodigoEquipoAction(slug: string) {
  const business = await getMyBusinessBySlug(slug);
  if (!business) return { error: "No encontramos tu comercio." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("crear_codigo_equipo", {
    p_business_id: business.id,
  });
  if (error) return { error: errorLegible(error, "panel:equipo") };

  revalidatePath(`/admin/${slug}/equipo`);
  return { ok: true as const, code: data as string };
}

export async function sacarDelEquipoAction(slug: string, staffId: string) {
  const business = await getMyBusinessBySlug(slug);
  if (!business) return { error: "No encontramos tu comercio." };

  const supabase = await createClient();
  // El .eq de business_id no es decorativo: sin él, un id de otra fila
  // borraría a alguien de un comercio ajeno si la RLS llegara a aflojarse.
  //
  // El count tampoco: un DELETE que la RLS descarta no devuelve error, devuelve
  // cero filas. Sin mirarlo, un empleado que llegara a la acción por fuera de
  // la pantalla vería "Lo sacamos del equipo" sin haber sacado a nadie.
  const { error, count } = await supabase
    .from("business_staff")
    .delete({ count: "exact" })
    .eq("id", staffId)
    .eq("business_id", business.id)
    .eq("role", "staff");
  if (error) return { error: errorLegible(error, "panel:equipo") };
  if (!count) return { error: "Sólo el dueño puede sacar gente del equipo." };

  revalidatePath(`/admin/${slug}/equipo`);
  return { ok: true as const };
}

export async function anularCodigoAction(slug: string, inviteId: string) {
  const business = await getMyBusinessBySlug(slug);
  if (!business) return { error: "No encontramos tu comercio." };

  const supabase = await createClient();
  const { error, count } = await supabase
    .from("business_staff_invites")
    .delete({ count: "exact" })
    .eq("id", inviteId)
    .eq("business_id", business.id)
    .is("used_at", null);
  if (error) return { error: errorLegible(error, "panel:equipo") };
  if (!count) return { error: "Sólo el dueño puede anular códigos." };

  revalidatePath(`/admin/${slug}/equipo`);
  return { ok: true as const };
}
