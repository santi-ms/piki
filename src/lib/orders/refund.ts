import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import {
  refundMPPayment,
  paymentAlreadyRefunded,
  getPlatformAccessToken,
} from "@/lib/mercadopago";

type CancelledOrder = {
  id: string;
  business_id: string;
  payment_method: string;
  payment_status: string;
  mercadopago_payment_id: string | null;
};

export type RefundOutcome =
  | { ok: true; via: "comercio" | "plataforma" | "ya_estaba" }
  | { ok: false; reason: string };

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

async function markRefunded(
  admin: ReturnType<typeof getAdminClient>,
  orderId: string,
): Promise<void> {
  const { error } = await admin
    .from("orders")
    .update({
      payment_status: "refunded",
      refund_failed_at: null,
      refund_failure_reason: null,
    })
    .eq("id", orderId)
    .eq("payment_status", "paid");
  if (error) {
    console.error(
      `[refundOrderIfPaid] Reembolso ejecutado pero no se pudo marcar payment_status='refunded' en el pedido ${orderId}:`,
      error.message,
    );
  }
}

// El SDK de Mercado Pago no tira `Error`, tira objetos planos. `String(err)`
// sobre eso da "[object Object]", que es lo que guardábamos en
// refund_failure_reason — el pedido #207 estuvo horas con ese motivo inútil
// tapando un 500 de MP. Acá se arma un texto que sirva para diagnosticar.
function describeError(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  if (typeof err === "string") return err;
  if (err && typeof err === "object") {
    const e = err as Record<string, unknown>;
    const parts = [e.status, e.error, e.message]
      .filter((v) => typeof v === "string" || typeof v === "number")
      .map(String);
    if (Array.isArray(e.cause) && e.cause.length > 0) {
      try {
        parts.push(JSON.stringify(e.cause));
      } catch {
        // cause con referencias circulares: mejor el texto sin ella que nada
      }
    }
    if (parts.length > 0) return parts.join(" — ");
    try {
      return JSON.stringify(err);
    } catch {
      // idem
    }
  }
  return String(err);
}

// Un pedido pagado con Mercado Pago que pasa a cancelled/rejected_by_business
// tiene que devolverle la plata al cliente — si no, el comercio (o el
// cliente cancelando su propio pedido) se queda con un pago ya cobrado sin
// entregar nada a cambio. No relanza: la cancelación del pedido ya se aplicó
// antes de llamar acá. Un fallo del reembolso se marca en refund_failed_at/
// refund_failure_reason para que aparezca en /admin-piki/reembolsos y quede
// visible para seguimiento manual, en vez de perderse solo en los logs.
export async function refundOrderIfPaid(order: CancelledOrder): Promise<RefundOutcome> {
  if (order.payment_method !== "mercadopago" || order.payment_status !== "paid") {
    return { ok: false, reason: "El pedido no tiene un pago de Mercado Pago para devolver." };
  }

  const admin = getAdminClient();

  if (!order.mercadopago_payment_id) {
    const reason =
      "Pedido marcado paid sin mercadopago_payment_id — no se puede reembolsar automáticamente.";
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return { ok: false, reason };
  }
  const paymentId = order.mercadopago_payment_id;

  const { data: business, error: bizError } = await admin
    .from("businesses")
    .select("mp_access_token, settles_via_platform")
    .eq("id", order.business_id)
    .single();

  if (bizError || !business) {
    const reason = `No se pudo obtener el comercio: ${bizError?.message ?? "comercio no encontrado"}`;
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return { ok: false, reason };
  }

  // Dos collectors posibles, en orden. El del comercio primero porque en los
  // pagos sin split es el único que corresponde. El de la plataforma después
  // porque en los pagos con `marketplace_fee` es el único que MP acepta: es
  // Piki quien tiene que devolver, y el comercio no puede ni desde su panel.
  const attempts: Array<{ via: "comercio" | "plataforma"; token: string }> = [];
  if (business.mp_access_token) {
    attempts.push({ via: "comercio", token: business.mp_access_token });
  }
  const platformToken = getPlatformAccessToken();
  if (platformToken) {
    attempts.push({ via: "plataforma", token: platformToken });
  }

  if (attempts.length === 0) {
    const reason =
      "El comercio no tiene access_token MP y tampoco hay token de plataforma — no se puede reembolsar automáticamente.";
    console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
    await markRefundFailed(admin, order.id, reason);
    return { ok: false, reason };
  }

  const failures: string[] = [];

  for (const [index, attempt] of attempts.entries()) {
    // Antes de cambiar de token, confirmar que el intento anterior no llegó a
    // devolver la plata igual (respuesta perdida, timeout). Sin este chequeo
    // un reintento a ciegas puede devolver el pago dos veces.
    if (index > 0) {
      try {
        if (await paymentAlreadyRefunded(paymentId)) {
          await markRefunded(admin, order.id);
          return { ok: true, via: "ya_estaba" };
        }
      } catch (err) {
        // Si no podemos verificar, no arriesgamos un segundo intento.
        const reason = `${failures.join(" | ")} | No se pudo verificar si el pago ya tenía reembolso antes de reintentar: ${describeError(err)}`;
        console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
        await markRefundFailed(admin, order.id, reason);
        return { ok: false, reason };
      }
    }

    try {
      // Clave por pedido y por collector: reintentar desde el panel no puede
      // generar una segunda devolución del mismo pago con el mismo token.
      await refundMPPayment(paymentId, attempt.token, `refund-${order.id}-${attempt.via}`);
      await markRefunded(admin, order.id);
      return { ok: true, via: attempt.via };
    } catch (err) {
      failures.push(`token de ${attempt.via}: ${describeError(err)}`);
    }
  }

  const reason = `Falló el reembolso MP (payment ${paymentId}) — ${failures.join(" | ")}`;
  console.error(`[refundOrderIfPaid] Pedido ${order.id}: ${reason}`);
  await markRefundFailed(admin, order.id, reason);
  return { ok: false, reason };
}
