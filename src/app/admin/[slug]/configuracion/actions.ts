"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type BusinessSettingsInput = {
  description: string;
  phone: string;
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
  const supabase = await createClient();
  const { error } = await supabase
    .from("businesses")
    .update({
      description: input.description.trim() || null,
      phone: input.phone.trim(),
      min_order_amount: input.min_order_amount,
      avg_prep_time_minutes: input.avg_prep_time_minutes,
      cover_url: input.cover_url.trim() || null,
      accepts_scheduled: input.accepts_scheduled,
      delivery_radius_km: input.delivery_radius_km,
    })
    .eq("id", businessId);
  if (error) return { error: error.message };
  revalidatePath(`/admin/${slug}`);
  revalidatePath(`/admin/${slug}/configuracion`);
  revalidatePath(`/comercio/${slug}`);
  revalidatePath("/");
  return { ok: true } as const;
}
