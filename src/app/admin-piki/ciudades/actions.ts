"use server";

import { revalidatePath } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";

async function assertAdmin() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") throw new Error("No autorizado");
}

export async function setCityPreLaunchAction(cityId: string, isPreLaunch: boolean) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("cities")
    .update({ is_pre_launch: isPreLaunch })
    .eq("id", cityId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/ciudades");
  revalidatePath("/inicio");
  return { ok: true } as const;
}

export async function setCityActiveAction(cityId: string, active: boolean) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("cities")
    .update({ active })
    .eq("id", cityId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/ciudades");
  revalidatePath("/inicio");
  return { ok: true } as const;
}

export async function createCityAction(data: {
  name: string;
  slug: string;
  centerLat: number;
  centerLng: number;
}) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase.from("cities").insert({
    name: data.name,
    slug: data.slug,
    center_lat: data.centerLat,
    center_lng: data.centerLng,
    active: true,
    is_pre_launch: true,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/ciudades");
  return { ok: true } as const;
}
