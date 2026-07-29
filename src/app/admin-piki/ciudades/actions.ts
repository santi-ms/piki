"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { CATALOG_TAGS } from "@/lib/cache-tags";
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
  // La lista de ciudades y el modo pre-lanzamiento van cacheados (ver
  // queries.ts). Sin esto, sacar una ciudad de pre-lanzamiento tardaba
  // hasta cinco minutos en verse.
  revalidateTag(CATALOG_TAGS.cities, "max");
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
  revalidateTag(CATALOG_TAGS.cities, "max");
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
  revalidateTag(CATALOG_TAGS.cities, "max");
  return { ok: true } as const;
}
