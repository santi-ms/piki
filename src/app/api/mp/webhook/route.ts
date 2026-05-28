import { NextRequest, NextResponse } from "next/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { getMPPayment } from "@/lib/mercadopago";
import { notifyBusinessOwnerNewOrder } from "@/lib/push/notifications";
import { emailCustomerOrderEvent } from "@/lib/email/order-events";

// Mercado Pago llama a este endpoint cuando cambia el estado de un pago.
// Docs: https://www.mercadopago.com.ar/developers/es/docs/your-integrations/notifications/webhooks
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

    // Obtener detalles del pago desde MP
    const payment = await getMPPayment(paymentId);
    const orderId = payment.external_reference;
    if (!orderId) {
      return NextResponse.json({ error: "sin external_reference" }, { status: 400 });
    }

    const admin = getAdminClient();

    // Mapear estado de MP a nuestro payment_status
    const mpStatus = payment.status; // approved | pending | rejected | cancelled
    let paymentStatus: "paid" | "pending" | "failed" | null = null;
    if (mpStatus === "approved") paymentStatus = "paid";
    else if (mpStatus === "pending" || mpStatus === "in_process") paymentStatus = "pending";
    else if (mpStatus === "rejected" || mpStatus === "cancelled") paymentStatus = "failed";

    if (!paymentStatus) {
      // Estado desconocido, ignorar
      return NextResponse.json({ ok: true });
    }

    // Actualizar el pedido
    const { data: order } = await admin
      .from("orders")
      .update({
        mercadopago_payment_id: paymentId,
        payment_status: paymentStatus,
        // Si el pago fue aprobado, pasar a pending_business para que el comercio lo vea
        ...(paymentStatus === "paid" ? { status: "pending_business" } : {}),
      })
      .eq("id", orderId)
      .eq("payment_method", "mercadopago")
      .select("id, status, payment_status")
      .maybeSingle();

    // Si se confirmó el pago, notificar al comercio y al cliente
    if (paymentStatus === "paid" && order) {
      await Promise.all([
        notifyBusinessOwnerNewOrder(orderId),
        emailCustomerOrderEvent(orderId, "confirmed"),
      ]);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[MP webhook]", err);
    // Siempre devolvemos 200 para que MP no reintente indefinidamente
    return NextResponse.json({ ok: true });
  }
}
