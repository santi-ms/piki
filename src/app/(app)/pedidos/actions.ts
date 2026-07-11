"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { notifyBusinessOwnerCancelled } from "@/lib/push/notifications";
import { refundOrderIfPaid } from "@/lib/orders/refund";

export async function cancelOrderAction(orderId: string) {
  const supabase = await createClient();
  const { data: order, error } = await supabase.rpc("customer_cancel_order", {
    p_order_id: orderId,
  });
  if (error) return { error: error.message };
  revalidatePath(`/pedidos`);
  revalidatePath(`/pedidos/${orderId}`);
  await notifyBusinessOwnerCancelled(orderId);
  if (order) await refundOrderIfPaid(order);
  return { ok: true } as const;
}

export async function rateOrderAction(
  orderId: string,
  stars: number,
  comment?: string,
  riderStars?: number,
  riderComment?: string,
) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_rating", {
    p_order_id: orderId,
    p_business_stars: stars,
    p_business_comment: comment ?? undefined,
    p_rider_stars: riderStars && riderStars > 0 ? riderStars : undefined,
    p_rider_comment:
      riderStars && riderStars > 0 && riderComment ? riderComment : undefined,
  });
  if (error) return { error: error.message };
  revalidatePath(`/pedidos/${orderId}`);
  return { ok: true } as const;
}
