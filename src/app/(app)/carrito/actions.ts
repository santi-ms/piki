"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { notifyBusinessOwnerNewOrder } from "@/lib/push/notifications";
import { emailCustomerOrderEvent } from "@/lib/email/order-events";
import { rateLimit } from "@/lib/rate-limit";

export type CheckoutItem = {
  product_id: string;
  quantity: number;
  // Ids de las opciones elegidas (tamaño, gustos, agregados). create_order las
  // valida del lado seguro y calcula el precio; puede venir vacío/omitido.
  options?: string[];
};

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
  phone: string;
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
  const phone = input.phone.trim();
  if (phone.length < 6) {
    return { error: "Ingresá un teléfono de contacto válido." };
  }
  // Guardamos el teléfono en el perfil (best-effort) para que el próximo
  // checkout ya venga precargado — no bloquea el pedido si falla.
  try {
    await supabase.from("profiles").update({ phone }).eq("id", user.id);
  } catch (err) {
    console.error("[checkout] Error guardando teléfono en el perfil:", err);
  }

  // 8 pedidos por usuario cada 5 minutos. Un cliente real nunca dispara
  // tantos checkouts seguidos; frena scripts que prueban cupones/stock a
  // fuerza bruta creando pedidos.
  const rl = await rateLimit("checkout", 8, 300, user.id);
  if (!rl.ok) {
    return { error: "Estás creando pedidos muy rápido. Esperá un momento." };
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

  // Guardamos el teléfono EN el pedido (snapshot), no solo en el perfil: así
  // queda asociado a este pedido aunque el perfil esté vacío o el cliente lo
  // cambie después. Vía admin client porque el cliente no puede editar orders
  // (RLS); auth.uid() nulo del service role saltea el guard de workflow.
  const newOrderId = data as unknown as string;
  if (newOrderId) {
    const { error: phoneErr } = await getAdminClient()
      .from("orders")
      .update({ customer_phone: phone })
      .eq("id", newOrderId);
    if (phoneErr) {
      console.error("[checkout] Error guardando teléfono en el pedido:", phoneErr.message);
    }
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

// Valida un cupón del lado del server (antes se llamaba validate_coupon
// directo desde el cliente, sin límite de intentos — dejaba probar códigos
// a fuerza bruta). Misma RPC, ahora detrás de rate limiting.
export async function validateCouponAction(
  code: string,
  subtotal: number,
  // De qué comercio es el carrito. Un cupón de un comercio sólo vale ahí; los
  // de Piki valen en todos. Sin esto, el cupón de la hamburguesería le cortaba
  // el pago a la pizzería.
  //
  // Acepta null porque el carrito puede no haber hidratado todavía. En ese caso
  // validate_coupon sólo deja pasar los de Piki, que es el lado seguro del
  // error: como mucho un cupón de comercio no se acepta todavía, nunca se
  // aplica donde no va.
  businessId: string | null,
): Promise<{ data: unknown } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  // 15 intentos por usuario cada 5 minutos — alcanza para typos legítimos,
  // frena la enumeración de códigos.
  const rl = await rateLimit("validate-coupon", 15, 300, user.id);
  if (!rl.ok) {
    return { error: "Probaste muchos cupones seguidos. Esperá un momento." };
  }

  const { data, error } = await supabase.rpc("validate_coupon", {
    p_code: code,
    p_subtotal: subtotal,
    p_business_id: businessId,
  } as never);
  if (error) return { error: error.message };
  return { data };
}
