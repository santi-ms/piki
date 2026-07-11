import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { refundMPPayment } from "@/lib/mercadopago";

type CancelledOrder = {
  id: string;
  business_id: string;
  payment_method: string;
  payment_status: string;
  mercadopago_payment_id: string | null;
};

// Un pedido pagado con Mercado Pago que pasa a cancelled/rejected_by_business
// tiene que devolverle la plata al cliente — si no, el comercio (o el
// cliente cancelando su propio pedido) se queda con un pago ya cobrado sin
// entregar nada a cambio. No relanza: la cancelación del pedido ya se aplicó
// antes de llamar acá, así que un fallo del reembolso queda logueado para
// seguimiento manual en vez de revertir la cancelación.
export async function refundOrderIfPaid(order: CancelledOrder): Promise<void> {
  if (order.payment_method !== "mercadopago" || order.payment_status !== "paid") {
    return;
  }
  if (!order.mercadopago_payment_id) {
    console.error(
      `[refundOrderIfPaid] Pedido ${order.id} marcado paid sin mercadopago_payment_id — no se puede reembolsar automáticamente.`,
    );
    return;
  }

  const admin = getAdminClient();
  const { data: business, error: bizError } = await admin
    .from("businesses")
    .select("mp_access_token")
    .eq("id", order.business_id)
    .single();

  if (bizError || !business?.mp_access_token) {
    console.error(
      `[refundOrderIfPaid] No se pudo obtener el access_token MP del comercio para reembolsar el pedido ${order.id}:`,
      bizError?.message,
    );
    return;
  }

  try {
    await refundMPPayment(order.mercadopago_payment_id, business.mp_access_token);
  } catch (err) {
    console.error(
      `[refundOrderIfPaid] Falló el reembolso MP del pedido ${order.id} (payment ${order.mercadopago_payment_id}):`,
      err,
    );
    return;
  }

  const { error: updateError } = await admin
    .from("orders")
    .update({ payment_status: "refunded" })
    .eq("id", order.id)
    .eq("payment_status", "paid");
  if (updateError) {
    console.error(
      `[refundOrderIfPaid] Reembolso ejecutado pero no se pudo marcar payment_status='refunded' en el pedido ${order.id}:`,
      updateError.message,
    );
  }
}
