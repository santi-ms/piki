import "server-only";
import { createClient } from "@/lib/supabase/server";

export type CuponPropio = {
  code: string;
  description: string | null;
  type: "percentage" | "fixed_amount" | "free_delivery";
  value: number;
  min_order_amount: number | null;
  max_discount: number | null;
  valid_until: string | null;
};

/**
 * Los cupones que la persona tiene disponibles para usar.
 *
 * Sale de `my_coupons`, que aplica los mismos criterios de validez que
 * `validate_coupon`. Tiene que ser así: ofrecer en pantalla un cupón que
 * después el checkout rechaza es peor que no ofrecerlo.
 *
 * Ante cualquier error devuelve la lista vacía. Esto se muestra al lado del
 * campo de cupón, así que si falla se sigue pudiendo tipear el código a mano.
 */
export async function getMisCupones(): Promise<CuponPropio[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("my_coupons" as never);
    if (error) throw error;
    return (data ?? []) as unknown as CuponPropio[];
  } catch (err) {
    console.error("[cupones] no se pudieron leer los cupones propios:", err);
    return [];
  }
}
