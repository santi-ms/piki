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
    .select("mp_access_token")
    .eq("id", order.business_id)
    .single();

  if (bizError || !business?.mp_access_token) {
    const reason = `No se pudo obtener el access_token MP del comercio: ${bizError?.message ?? "sin token"}`;
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return;
  }

  try {
    await refundMPPayment(order.mercadopago_payment_id, business.mp_access_token);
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
