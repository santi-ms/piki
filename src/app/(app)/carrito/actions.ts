"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { notifyBusinessOwnerNewOrder } from "@/lib/push/notifications";
import { emailCustomerOrderEvent } from "@/lib/email/order-events";

export type CheckoutItem = { product_id: string; quantity: number };

export type NewAddressInput = {
  label: string;
  street: string;
  number?: string;
  apartment?: string;
  neighborhood?: string;
  reference?: string;
  lat: number;
  lng: number;
  is_default?: boolean;
};

export type CheckoutInput = {
  businessId: string;
  items: CheckoutItem[];
  paymentMethod: "cash" | "mercadopago";
  cashChangeFor?: number;
  customerNotes?: string;
  addressId?: string;
  newAddress?: NewAddressInput;
  scheduledFor?: string; // ISO timestamp; omit for 'lo antes posible'.
  couponCode?: string;
};

export async function checkoutAction(
  input: CheckoutInput,
): Promise<{ error: string } | { orderId: string } | never> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  if (!input.items.length) return { error: "Tu carrito está vacío." };
  if (!input.addressId && !input.newAddress) {
    return { error: "Elegí una dirección de entrega." };
  }

  const { data, error } = await supabase.rpc("create_order", {
    p_business_id: input.businessId,
    p_items: input.items,
    p_payment_method: input.paymentMethod,
    p_address_id: input.addressId ?? undefined,
    p_new_address: input.newAddress ?? undefined,
    p_customer_notes: input.customerNotes ?? undefined,
    p_cash_change_for: input.cashChangeFor ?? undefined,
    p_scheduled_for: input.scheduledFor ?? undefined,
    p_coupon_code: input.couponCode ?? undefined,
  });

  if (error) {
    return { error: error.message ?? "No pudimos crear el pedido." };
  }

  // Cash orders go straight to pending_business — the comercio needs to know
  // right away. MP-paid orders will fire from the payment webhook instead.
  if (input.paymentMethod === "cash" && data) {
    const orderId = data as unknown as string;
    // Cada notificación en su propio try/catch para que un fallo de email/push
    // no rompa el checkout del cliente.
    try {
      await notifyBusinessOwnerNewOrder(orderId);
    } catch (err) {
      console.error("[checkout] Error notificando al comercio:", err);
    }
    try {
      await emailCustomerOrderEvent(orderId, "confirmed");
    } catch (err) {
      console.error("[checkout] Error enviando email al cliente:", err);
    }
  }

  revalidatePath("/pedidos", "page");

  // Para pagos con MP no redirigimos acá — el cliente llama a /api/mp/preference
  // con el orderId y luego redirige a la URL de MP.
  if (input.paymentMethod === "mercadopago") {
    return { orderId: data as unknown as string };
  }

  redirect(`/pedidos/${data}?nuevo=1`);
}
