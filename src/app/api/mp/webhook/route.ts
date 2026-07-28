import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "crypto";
import { getAdminClient } from "@/lib/supabase/admin";
import { getMPPayment } from "@/lib/mercadopago";
import { notifyBusinessOwnerNewOrder } from "@/lib/push/notifications";
import { emailCustomerOrderEvent } from "@/lib/email/order-events";
import { refundOrderIfPaid } from "@/lib/orders/refund";
import { sendTelegramToAdmin } from "@/lib/telegram/notify";

const WEBHOOK_SECRET = process.env.MP_WEBHOOK_SECRET;

/**
 * Verifica la firma HMAC-SHA256 que MP incluye en el header x-signature.
 * Docs: https://www.mercadopago.com.ar/developers/es/docs/checkout-pro/payment-notifications
 *
 * Formato: x-signature: ts=<timestamp>,v1=<hmac_hex>
 * Template: id:<data.id en minúsculas>;request-id:<header x-request-id>;ts:<ts>;
 *
 * La versión anterior de este manifest usaba campos que no existen en la
 * spec real de MP (`request-date-created`, `data.id` sin el request-id) —
 * ninguna clave secreta iba a producir jamás un HMAC coincidente, así que
 * todas las notificaciones se rechazaban con 401 sin importar qué secret
 * estuviera configurado.
 */
function verifyMPSignature(
  req: NextRequest,
  dataId: string,
): boolean {
  if (!WEBHOOK_SECRET) {
    // Sin secret configurado no podemos verificar que el webhook venga
    // realmente de Mercado Pago — rechazar en vez de aceptar a ciegas.
    // Si hace falta probar en local sin el secret real, configurar
    // MP_WEBHOOK_SECRET en .env.local con cualquier valor consistente
    // con el usado para firmar en el simulador de MP.
    console.error(
      "[MP webhook] MP_WEBHOOK_SECRET no configurado — rechazando notificación",
    );
    return false;
  }

  const signatureHeader = req.headers.get("x-signature");
  if (!signatureHeader) {
    console.error("[MP webhook] Header x-signature ausente");
    return false;
  }
  const requestId = req.headers.get("x-request-id");
  if (!requestId) {
    console.error("[MP webhook] Header x-request-id ausente");
    return false;
  }

  // Parsear "ts=1234,v1=abcd..." → { ts: "1234", v1: "abcd..." }
  const parts: Record<string, string> = {};
  for (const part of signatureHeader.split(",")) {
    const idx = part.indexOf("=");
    if (idx !== -1) parts[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }
  const { ts, v1 } = parts;
  if (!ts || !v1) {
    console.error("[MP webhook] Header x-signature malformado:", signatureHeader);
    return false;
  }

  const manifest = `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const computed = createHmac("sha256", WEBHOOK_SECRET)
    .update(manifest)
    .digest("hex");

  // Comparación timing-safe para evitar timing attacks
  try {
    return timingSafeEqual(Buffer.from(computed), Buffer.from(v1));
  } catch {
    return false;
  }
}

// Mercado Pago llama a este endpoint cuando cambia el estado de un pago.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // MP envía distintos tipos de notificaciones; solo nos interesan los pagos
    const type = body.type ?? body.topic;
    if (type !== "payment") {
      return NextResponse.json({ ok: true });
    }

    const paymentId = String(body.data?.id ?? body.id ?? "");
    if (!paymentId) {
      return NextResponse.json({ error: "sin payment id" }, { status: 400 });
    }

    // ── 1. Verificar firma ────────────────────────────────────────────────────
    if (!verifyMPSignature(req, paymentId)) {
      return NextResponse.json({ error: "firma inválida" }, { status: 401 });
    }

    const admin = getAdminClient();

    // ── 2. Idempotencia: si el pago ya fue procesado, no hacer nada ──────────
    const { data: existing } = await admin
      .from("orders")
      .select("id, payment_status")
      .eq("mercadopago_payment_id", paymentId)
      .maybeSingle();

    if (existing?.payment_status === "paid") {
      return NextResponse.json({ ok: true, skipped: "ya procesado" });
    }

    // ── 3. Obtener detalles del pago desde MP ─────────────────────────────────
    const payment = await getMPPayment(paymentId);
    const orderId = payment.external_reference;
    if (!orderId) {
      return NextResponse.json({ error: "sin external_reference" }, { status: 400 });
    }

    // Mapear estado MP → payment_status interno
    const mpStatus = payment.status;
    let paymentStatus: "paid" | "pending" | "failed" | null = null;
    if (mpStatus === "approved") paymentStatus = "paid";
    else if (mpStatus === "pending" || mpStatus === "in_process") paymentStatus = "pending";
    else if (mpStatus === "rejected" || mpStatus === "cancelled") paymentStatus = "failed";

    if (!paymentStatus) {
      return NextResponse.json({ ok: true }); // estado desconocido, ignorar
    }

    // ── 4. Actualizar el pedido ───────────────────────────────────────────────
    // Solo actualizamos si la orden sigue en pending_payment. Si fue
    // cancelada automáticamente (pg_cron tras 45 min) o por el cliente y MP
    // aprueba el pago después (típico con medios offline como Rapipago/Pago
    // Fácil, que tardan horas/días), no la resucitamos — pero el dinero ya
    // fue capturado, así que hay que reembolsarlo en vez de quedárselo.
    const { data: order, error: updateError } = await admin
      .from("orders")
      .update({
        mercadopago_payment_id: paymentId,
        payment_status: paymentStatus,
        // Aprobado → el comercio tiene que verlo
        ...(paymentStatus === "paid" ? { status: "pending_business" } : {}),
      })
      .eq("id", orderId)
      .eq("payment_method", "mercadopago")
      .eq("status", "pending_payment")
      .select("id, status, payment_status")
      .maybeSingle();

    // Error real de DB (no "sin filas"): retornamos 500 para que MP reintente.
    if (updateError) {
      console.error("[MP webhook] Error actualizando pedido:", updateError);
      return NextResponse.json({ error: "db_error" }, { status: 500 });
    }

    if (paymentStatus === "paid" && !order) {
      const { data: staleOrder } = await admin
        .from("orders")
        .update({ mercadopago_payment_id: paymentId, payment_status: "paid" })
        .eq("id", orderId)
        .eq("status", "cancelled")
        .neq("payment_status", "paid")
        .neq("payment_status", "refunded")
        .select("id, business_id, payment_method")
        .maybeSingle();

      if (staleOrder) {
        console.error(
          `[MP webhook] Pago aprobado después de cancelar el pedido ${orderId} — reembolsando automáticamente.`,
        );
        await refundOrderIfPaid({
          id: staleOrder.id,
          business_id: staleOrder.business_id,
          payment_method: staleOrder.payment_method,
          payment_status: "paid",
          mercadopago_payment_id: paymentId,
        });
        return NextResponse.json({ ok: true });
      }

      // El pedido no estaba ni en pending_payment ni cancelado: ya está en
      // curso o entregado, y con OTRO payment_id. O sea que el cliente pagó
      // dos veces el mismo pedido — pasa si abre el init_point en dos
      // pestañas, o si reintenta y después se acredita el primer intento
      // offline. Antes esto caía en un `ok` silencioso: la plata quedaba en la
      // cuenta del comercio, sin registro en orders y sin que nadie se
      // enterara. Se reembolsa el pago duplicado y se avisa.
      const { data: dup } = await admin
        .from("orders")
        .select("id, order_number, business_id, payment_method, mercadopago_payment_id, total")
        .eq("id", orderId)
        .maybeSingle();

      if (dup && dup.mercadopago_payment_id !== paymentId) {
        console.error(
          `[MP webhook] Pago duplicado ${paymentId} sobre el pedido ${orderId} (ya pagado con ${dup.mercadopago_payment_id}) — reembolsando el duplicado.`,
        );
        await refundOrderIfPaid({
          id: dup.id,
          business_id: dup.business_id,
          payment_method: dup.payment_method,
          payment_status: "paid",
          mercadopago_payment_id: paymentId,
        });
        try {
          await sendTelegramToAdmin(
            `💸 Pago duplicado en el pedido #${dup.order_number}\n\n` +
              `Se cobró dos veces (${paymentId} además de ${dup.mercadopago_payment_id}). ` +
              `Se pidió el reembolso del duplicado automáticamente — verificá en Mercado Pago que haya salido.`,
          );
        } catch (err) {
          console.error("[MP webhook] Telegram pago duplicado:", err);
        }
      }
      return NextResponse.json({ ok: true });
    }

    // ── 5. Notificaciones: cada una en su propio try/catch ───────────────────
    if (paymentStatus === "paid" && order) {
      try {
        await notifyBusinessOwnerNewOrder(orderId);
      } catch (err) {
        console.error("[MP webhook] Error notificando al comercio:", err);
      }
      try {
        await emailCustomerOrderEvent(orderId, "confirmed");
      } catch (err) {
        console.error("[MP webhook] Error enviando email al cliente:", err);
      }
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[MP webhook] Error inesperado:", err);
    // 500 para que MP reintente — errores inesperados son transitorios.
    // Los casos permanentes (firma inválida, pago ya procesado, orderId vacío)
    // ya retornan antes de llegar acá con el código apropiado.
    return NextResponse.json({ error: "error_inesperado" }, { status: 500 });
  }
}
