import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import { refundMPPayment, getPlatformAccessToken } from "@/lib/mercadopago";

type CancelledOrder = {
  id: string;
  business_id: string;
  payment_method: string;
  payment_status: string;
  mercadopago_payment_id: string | null;
};

async function markRefundFailed(
  admin: ReturnType<typeof getAdminClient>,
  orderId: string,
  reason: string,
): Promise<void> {
  await admin
    .from("orders")
    .update({ refund_failed_at: new Date().toISOString(), refund_failure_reason: reason })
    .eq("id", orderId);
}

// Un pedido pagado con Mercado Pago que pasa a cancelled/rejected_by_business
// tiene que devolverle la plata al cliente — si no, el comercio (o el
// cliente cancelando su propio pedido) se queda con un pago ya cobrado sin
// entregar nada a cambio. No relanza: la cancelación del pedido ya se aplicó
// antes de llamar acá. Un fallo del reembolso se marca en refund_failed_at/
// refund_failure_reason para que aparezca en /admin-piki/reembolsos y quede
// visible para seguimiento manual, en vez de perderse solo en los logs.
export async function refundOrderIfPaid(order: CancelledOrder): Promise<void> {
  if (order.payment_method !== "mercadopago" || order.payment_status !== "paid") {
    return;
  }

  const admin = getAdminClient();

  if (!order.mercadopago_payment_id) {
    const reason =
      "Pedido marcado paid sin mercadopago_payment_id — no se puede reembolsar automáticamente.";
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return;
  }

  const { data: business, error: bizError } = await admin
    .from("businesses")
    .select("mp_access_token, settles_via_platform")
    .eq("id", order.business_id)
    .single();

  if (bizError || !business) {
    const reason = `No se pudo obtener el comercio: ${bizError?.message ?? "comercio no encontrado"}`;
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return;
  }

  // El collector original fue el token del comercio, o el de la plataforma
  // si es un comercio `settles_via_platform` sin cuenta MP propia — el
  // reembolso tiene que salir de la misma cuenta que cobró.
  if (!business.mp_access_token && !business.settles_via_platform) {
    const reason =
      "El comercio no tiene access_token MP ni settles_via_platform — no se puede reembolsar automáticamente.";
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return;
  }
  const collectorAccessToken = business.mp_access_token ?? getPlatformAccessToken();

  try {
    await refundMPPayment(order.mercadopago_payment_id, collectorAccessToken);
  } catch (err) {
    const reason = `Falló el reembolso MP (payment ${order.mercadopago_payment_id}): ${
      err instanceof Error ? err.message : String(err)
    }`;
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return;
  }

  const { error: updateError } = await admin
    .from("orders")
    .update({
      payment_status: "refunded",
      refund_failed_at: null,
      refund_failure_reason: null,
    })
    .eq("id", order.id)
    .eq("payment_status", "paid");
  if (updateError) {
    console.error(
      `[refundOrderIfPaid] Reembolso ejecutado pero no se pudo marcar payment_status='refunded' en el pedido ${order.id}:`,
      updateError.message,
    );
  }
}
