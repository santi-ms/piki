import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { createMPPreference } from "@/lib/mercadopago";

export async function POST(req: NextRequest) {
  try {
    const { orderId } = await req.json();
    if (!orderId) {
      return NextResponse.json({ error: "orderId requerido" }, { status: 400 });
    }

    // Verificar que el usuario está autenticado
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "No autenticado" }, { status: 401 });
    }

    const admin = getAdminClient();

    // Obtener el pedido con datos del comercio e items
    const { data: order, error: orderErr } = await admin
      .from("orders")
      .select(
        `id, order_number, subtotal, delivery_fee, total, commission_amount,
         business:businesses!orders_business_id_fkey (
           id, name, mp_access_token
         ),
         items:order_items ( product_name, quantity, unit_price )`,
      )
      .eq("id", orderId)
      .eq("customer_id", user.id)
      .eq("payment_method", "mercadopago")
      .maybeSingle();

    if (orderErr || !order) {
      return NextResponse.json(
        { error: "Pedido no encontrado" },
        { status: 404 },
      );
    }

    const business = order.business as {
      id: string;
      name: string;
      mp_access_token: string | null;
    } | null;

    if (!business?.mp_access_token) {
      return NextResponse.json(
        { error: "Este comercio todavía no tiene Mercado Pago conectado" },
        { status: 400 },
      );
    }

    const deliveryFee = Number(order.delivery_fee ?? 0);
    const commissionAmount = Number(order.commission_amount ?? 0);

    const items = [
      // Productos del pedido
      ...(
        order.items as Array<{
          product_name: string;
          quantity: number;
          unit_price: number;
        }>
      ).map((i) => ({
        name: i.product_name,
        quantity: i.quantity,
        unit_price: Number(i.unit_price),
      })),
      // Costo de envío como ítem separado (si aplica)
      ...(deliveryFee > 0
        ? [{ name: "Envío", quantity: 1, unit_price: deliveryFee }]
        : []),
    ];

    // marketplace_fee = comisión Piki sobre productos + costo de envío completo
    // El envío va íntegro a Piki (para pagar al rider).
    // El comercio recibe: subtotal - comisión Piki.
    const marketplaceFee = commissionAmount + deliveryFee;

    const preference = await createMPPreference({
      orderId: order.id,
      items,
      marketplaceFee,
      businessAccessToken: business.mp_access_token,
    });

    // Guardar el ID de preferencia en el pedido
    await admin
      .from("orders")
      .update({ mp_preference_id: preference.id })
      .eq("id", orderId);

    // En modo prueba usar sandbox_init_point, en producción init_point
    const isTest = business.mp_access_token.startsWith("TEST-");
    const checkoutUrl = isTest
      ? preference.sandbox_init_point
      : preference.init_point;

    return NextResponse.json({ checkoutUrl });
  } catch (err) {
    console.error("[MP preference]", err);
    return NextResponse.json(
      { error: "Error al crear el pago" },
      { status: 500 },
    );
  }
}
