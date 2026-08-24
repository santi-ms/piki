"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type CuponInput = {
  id?: string;
  code: string;
  description: string;
  type: "percentage" | "fixed_amount";
  value: number;
  min_order_amount: number | null;
  max_uses: number | null;
  max_uses_per_user: number;
  valid_until: string | null;
  is_active: boolean;
};

// El código de Postgres para "chocaste con un índice único". Sin traducirlo, al
// dueño le llegaba tal cual: "duplicate key value violates unique constraint
// coupons_code_upper_key".
const CODIGO_REPETIDO = "23505";

function traducir(error: { code?: string; message: string }): string {
  if (error.code === CODIGO_REPETIDO) {
    return "Ese código ya está usado en Piki. Probá con otro — por ejemplo, agregándole el nombre de tu local.";
  }
  return error.message;
}

/**
 * Crea o edita un cupón del comercio.
 *
 * Va por RPC y no por un insert directo porque la tabla `coupons` no tiene
 * policy de escritura para dueños: la única que existe es para admin. La RPC
 * es SECURITY DEFINER y verifica adentro que quien llama sea dueño de ese
 * comercio — y en el UPDATE filtra además por business_id, así que mandar el
 * id de un cupón ajeno no alcanza para editarlo.
 */
export async function guardarCuponAction(
  slug: string,
  businessId: string,
  input: CuponInput,
): Promise<{ error: string } | { ok: true; id: string }> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("business_upsert_coupon", {
    p_business_id: businessId,
    p_code: input.code,
    p_description: input.description,
    p_type: input.type,
    p_value: input.value,
    p_id: input.id ?? undefined,
    p_min_order_amount: input.min_order_amount ?? undefined,
    p_max_uses: input.max_uses ?? undefined,
    p_max_uses_per_user: input.max_uses_per_user,
    p_valid_until: input.valid_until ?? undefined,
    p_is_active: input.is_active,
  });
  if (error) return { error: traducir(error) };

  revalidatePath(`/admin/${slug}/promociones`);
  return { ok: true, id: (data as string) ?? "" };
}

/**
 * Borra el cupón, o lo apaga si ya se usó.
 *
 * La decisión la toma la RPC: si hay pedidos que lo usaron, borrarlo se
 * llevaría puesto el historial que explica esos descuentos, así que lo
 * desactiva en vez de borrarlo.
 */
export async function borrarCuponAction(
  slug: string,
  businessId: string,
  id: string,
): Promise<{ error: string } | { ok: true }> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("business_delete_coupon", {
    p_business_id: businessId,
    p_id: id,
  });
  if (error) return { error: traducir(error) };

  revalidatePath(`/admin/${slug}/promociones`);
  return { ok: true };
}
