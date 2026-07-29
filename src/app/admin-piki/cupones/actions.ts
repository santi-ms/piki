"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { CATALOG_TAGS } from "@/lib/cache-tags";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";
import type { Database } from "@/lib/supabase/types";

async function assertAdmin() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") throw new Error("No autorizado");
}

type CouponType = Database["public"]["Enums"]["coupon_type"];

export type UpsertCouponInput = {
  id?: string;
  code: string;
  description: string;
  type: CouponType;
  value: number;
  min_order_amount?: number | null;
  max_discount?: number | null;
  max_uses?: number | null;
  max_uses_per_user?: number;
  valid_from?: string;
  valid_until?: string | null;
  is_active: boolean;
};

export async function upsertCouponAction(
  input: UpsertCouponInput,
): Promise<{ error: string } | { ok: true; id: string }> {
  await assertAdmin();
  const supabase = getAdminClient();
  const { data, error } = await supabase.rpc("admin_upsert_coupon", {
    p_id: input.id ?? undefined,
    p_code: input.code,
    p_description: input.description,
    p_type: input.type,
    p_value: input.value,
    p_min_order_amount: input.min_order_amount ?? undefined,
    p_max_discount: input.max_discount ?? undefined,
    p_max_uses: input.max_uses ?? undefined,
    p_max_uses_per_user: input.max_uses_per_user ?? 1,
    p_valid_from: input.valid_from ?? undefined,
    p_valid_until: input.valid_until ?? undefined,
    p_is_active: input.is_active,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/cupones");
  // La card de "tenés $2500 de bienvenida" del home lee si el cupón está
  // activo, y eso va cacheado.
  revalidateTag(CATALOG_TAGS.coupons, "max");
  const row = data as { id: string } | null;
  return { ok: true, id: row?.id ?? input.id ?? "" };
}

export async function deleteCouponAction(
  id: string,
): Promise<{ error: string } | { ok: true }> {
  await assertAdmin();
  const supabase = getAdminClient();
  const { error } = await supabase.rpc("admin_delete_coupon", { p_id: id });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki/cupones");
  // La card de "tenés $2500 de bienvenida" del home lee si el cupón está
  // activo, y eso va cacheado.
  revalidateTag(CATALOG_TAGS.coupons, "max");
  return { ok: true };
}
