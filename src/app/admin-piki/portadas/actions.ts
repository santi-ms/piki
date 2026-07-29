"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";

async function assertAdmin() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") throw new Error("No autorizado");
}

export async function updateBusinessImagesAction(
  businessId: string,
  slug: string,
  coverUrl: string | null,
  logoUrl: string | null,
) {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase
    .from("businesses")
    .update({ cover_url: coverUrl, logo_url: logoUrl })
    .eq("id", businessId);
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/portadas");
  revalidatePath("/inicio");
  revalidateTag(CATALOG_TAGS.businesses, "max");
  revalidatePath(`/comercio/${slug}`);
  return { ok: true };
}
