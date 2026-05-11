"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function cancelOrderAction(orderId: string) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("customer_cancel_order", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/pedidos`);
  revalidatePath(`/pedidos/${orderId}`);
  return { ok: true } as const;
}

export async function rateOrderAction(
  orderId: string,
  stars: number,
  comment?: string,
) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_rating", {
    p_order_id: orderId,
    p_business_stars: stars,
    p_business_comment: comment ?? undefined,
  });
  if (error) return { error: error.message };
  revalidatePath(`/pedidos/${orderId}`);
  return { ok: true } as const;
}
