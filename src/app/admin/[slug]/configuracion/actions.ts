"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import { errorLegible } from "@/lib/errores-legibles";

export type HourRow = {
  day_of_week: number; // 0 = Sunday, ..., 6 = Saturday (Postgres dow)
  is_closed: boolean;
  opens_at: string; // "HH:MM"
  closes_at: string; // "HH:MM"
};

export async function updateBusinessHoursAction(
  slug: string,
  businessId: string,
  rows: HourRow[],
) {
  if (rows.length === 0) return { error: "Sin horarios para guardar." };

  const supabase = await createClient();

  // Reemplazo atómico vía RPC (delete + insert en una transacción). Soporta
  // varias franjas por día (horario partido con siesta) — el viejo upsert por
  // (business_id, day_of_week) sólo permitía una franja. La RPC valida que el
  // que llama sea dueño del comercio (o admin).
  const { error } = await supabase.rpc("set_business_hours", {
    p_business_id: businessId,
    p_rows: rows.map((r) => ({
      day_of_week: r.day_of_week,
      opens_at: r.opens_at,
      closes_at: r.closes_at,
      is_closed: r.is_closed,
    })),
  });
  if (error) return { error: errorLegible(error, "panel:configuracion") };

  revalidatePath(`/admin/${slug}/configuracion`);
  revalidatePath(`/comercio/${slug}`);
  // Cambiar los horarios cambia si el comercio figura abierto en el home,
  // que va cacheado un minuto.
  revalidateTag(CATALOG_TAGS.businesses, "max");
  return { ok: true } as const;
}

export type BusinessSettingsInput = {
  description: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  lat: number;
  lng: number;
  min_order_amount: number | null;
  avg_prep_time_minutes: number | null;
  cover_url: string;
  accepts_scheduled: boolean;
  solo_encargo: boolean;
  entrega_desde: string | null;
  accepts_cash: boolean;
  delivery_radius_km: number | null;
  return_policy: string;
};

export async function updateBusinessSettingsAction(
  slug: string,
  businessId: string,
  input: BusinessSettingsInput,
) {
  if (!input.street.trim()) {
    return { error: "La calle no puede estar vacía." };
  }
  if (
    typeof input.lat !== "number" ||
    typeof input.lng !== "number" ||
    Number.isNaN(input.lat) ||
    Number.isNaN(input.lng)
  ) {
    return { error: "Coordenadas inválidas. Movés el pin en el mapa." };
  }
  // Por encargo sin hora de entrega es un comercio al que nadie le puede
  // pedir: create_order rechaza todo hasta que la cargue.
  const entregaDesde = input.entrega_desde?.trim() || null;
  if (input.solo_encargo && !entregaDesde) {
    return { error: "Si trabajás por encargo, cargá a partir de qué hora entregás." };
  }
  if (entregaDesde && !/^\d{2}:\d{2}$/.test(entregaDesde)) {
    return { error: "La hora de entrega tiene que ser HH:MM." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({
      description: input.description.trim() || null,
      phone: input.phone.trim(),
      street: input.street.trim(),
      number: input.number.trim() || null,
      neighborhood: input.neighborhood.trim() || null,
      min_order_amount: input.min_order_amount,
      avg_prep_time_minutes: input.avg_prep_time_minutes,
      cover_url: input.cover_url.trim() || null,
      // Por encargo implica programado: sin esto, el dueño tendría que acordarse
      // de prender las dos casillas o el checkout no le ofrecería la hora.
      accepts_scheduled: input.accepts_scheduled || input.solo_encargo,
      solo_encargo: input.solo_encargo,
      entrega_desde: input.solo_encargo ? entregaDesde : null,
      accepts_cash: input.accepts_cash,
      delivery_radius_km: input.delivery_radius_km,
      return_policy: input.return_policy.trim() || null,
    })
    .eq("id", businessId);
  if (error) return { error: errorLegible(error, "panel:configuracion") };

  // Geography column can't be updated via the JS client (postgrest serializes
  // it as the raw type, not as a (lat, lng) pair). Use the dedicated RPC.
  const { error: locErr } = await supabase.rpc("update_business_location", {
    p_business_id: businessId,
    p_lat: input.lat,
    p_lng: input.lng,
  });
  if (locErr) return { error: errorLegible(locErr, "panel:configuracion") };

  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/configuracion`);
  revalidatePath(`/comercio/${slug}`);
  revalidatePath("/");
  revalidateTag(CATALOG_TAGS.businesses, "max");
  return { ok: true } as const;
}
