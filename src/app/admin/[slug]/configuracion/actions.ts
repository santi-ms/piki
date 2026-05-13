"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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
  const supabase = await createClient();
  // Wipe + re-insert is the simplest correct path: 7 rows, never grows.
  const { error: delErr } = await supabase
    .from("business_hours")
    .delete()
    .eq("business_id", businessId);
  if (delErr) return { error: delErr.message };
  const payload = rows.map((r) => ({
    business_id: businessId,
    day_of_week: r.day_of_week,
    opens_at: r.opens_at,
    closes_at: r.closes_at,
    is_closed: r.is_closed,
  }));
  if (payload.length > 0) {
    const { error: insErr } = await supabase
      .from("business_hours")
      .insert(payload);
    if (insErr) return { error: insErr.message };
  }
  revalidatePath(`/admin/${slug}/configuracion`);
  revalidatePath(`/comercio/${slug}`);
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
  delivery_radius_km: number | null;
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
      accepts_scheduled: input.accepts_scheduled,
      delivery_radius_km: input.delivery_radius_km,
    })
    .eq("id", businessId);
  if (error) return { error: error.message };

  // Geography column can't be updated via the JS client (postgrest serializes
  // it as the raw type, not as a (lat, lng) pair). Use the dedicated RPC.
  const { error: locErr } = await supabase.rpc("update_business_location", {
    p_business_id: businessId,
    p_lat: input.lat,
    p_lng: input.lng,
  });
  if (locErr) return { error: locErr.message };

  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/configuracion`);
  revalidatePath(`/comercio/${slug}`);
  revalidatePath("/");
  return { ok: true } as const;
}
