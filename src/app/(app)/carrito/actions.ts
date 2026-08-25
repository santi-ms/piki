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
  /**
   * Sólo para pedidos sin cuenta. A un registrado el nombre le sale del perfil;
   * un invitado no tiene ninguno cargado y saldría como "Usuario" en el panel
   * del comercio, en la pantalla del repartidor y en el aviso de Telegram.
   */
  customerName?: string;
};

// Un teléfono que no sirve para llamar es un pedido que no se entrega, y con un
// invitado no hay mail ni historial para rastrearlo. No se puede validar de
// verdad sin un SMS, pero sí descartar lo obviamente falso: menos de 8 dígitos,
// o todos los dígitos iguales (000000000, 111111111).
function telefonoUsable(phone: string): boolean {
  const digitos = phone.replace(/\D/g, "");
  if (digitos.length < 8 || digitos.length > 15) return false;
  return !/^(\d)\1+$/.test(digitos);
}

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
  const esInvitado = user.is_anonymous === true;

  if (esInvitado) {
    // El candado de verdad está en el trigger de orders (migración 138), que es
    // el único punto por el que pasan todos los caminos. Éste está para dar un
    // mensaje entendible en vez de un error crudo de Postgres.
    if (input.paymentMethod !== "mercadopago") {
      return {
        error: "Sin cuenta sólo se puede pagar con Mercado Pago. Creá tu cuenta para pagar en efectivo.",
      };
    }
    if (!telefonoUsable(phone)) {
      return { error: "Ingresá un celular de verdad: sin él no te pueden entregar el pedido." };
    }
    const nombre = (input.customerName ?? "").trim().replace(/\s+/g, " ");
    if (nombre.length < 3) {
      return { error: "Poné tu nombre para que sepan a quién entregarle." };
    }
    // Acá NO es best-effort: el comercio y el repartidor leen el nombre y el
    // teléfono desde profiles, y un invitado no tiene nada cargado. Si esto
    // falla y seguimos, sale un pedido a nombre de "Usuario" sin teléfono, que
    // nadie puede entregar. Se escribe ANTES de crear el pedido.
    const { error: perfilErr } = await supabase
      .from("profiles")
      .update({ full_name: nombre.slice(0, 80), phone })
      .eq("id", user.id);
    if (perfilErr) {
      console.error("[checkout] No se pudo guardar el contacto del invitado:", perfilErr.message);
      return { error: "No pudimos guardar tus datos de contacto. Probá de nuevo." };
    }
  } else {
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
  }

  // 8 pedidos cada 5 minutos. Un cliente real nunca dispara tantos checkouts
  // seguidos; frena scripts que prueban cupones/stock a fuerza bruta creando
  // pedidos.
  //
  // Para un invitado la clave NO lleva el id de usuario: una cuenta anónima se
  // descarta y se saca otra, así que contar por usuario es contar por intento y
  // el límite deja de existir. Sin `extra`, la clave queda sólo por IP, que es
  // lo más parecido a "el mismo que insiste" que tenemos sin pedirle nada.
  const rl = esInvitado
    ? await rateLimit("checkout", 8, 300)
    : await rateLimit("checkout", 8, 300, user.id);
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
