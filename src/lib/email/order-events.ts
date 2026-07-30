import "server-only";
import { orderCode } from "@/lib/order-code";
import { getAdminClient } from "@/lib/supabase/admin";
import { sendEmail } from "./send";
import { orderConfirmedEmail } from "./templates";

type Event = "confirmed";

// Send the customer-facing email that matches the lifecycle event. Best-
// effort: bails silently if any data is missing so order-state transitions
// are never blocked by email failures.
export async function emailCustomerOrderEvent(
  orderId: string,
  event: Event,
): Promise<void> {
  try {
    const admin = getAdminClient();
    const { data: order, error } = await admin
      .from("orders")
      .select(
        `id, order_number, customer_id, total,
         business:businesses(name),
         items:order_items(quantity, product_name, selected_options),
         rider:riders(user:profiles!riders_user_id_fkey(full_name))`,
      )
      .eq("id", orderId)
      .maybeSingle();
    if (error || !order) return;

    const biz = Array.isArray(order.business) ? order.business[0] : order.business;
    const businessName = biz?.name ?? "el comercio";
    const items = (order.items ?? []) as Array<{
      quantity: number;
      product_name: string;
      selected_options: unknown;
    }>;
    // auth.users isn't in the public schema, so use the auth admin API.
    const [{ data: profile }, { data: authUser }] = await Promise.all([
      admin
        .from("profiles")
        .select("full_name")
        .eq("id", order.customer_id)
        .maybeSingle(),
      admin.auth.admin.getUserById(order.customer_id),
    ]);
    const email = authUser?.user?.email ?? null;
    if (!email) return;

    const customerName = profile?.full_name ?? "";

    let tpl: { subject: string; html: string };
    if (event === "confirmed") {
      tpl = orderConfirmedEmail(
        customerName,
        orderCode(order.id),
        order.id,
        businessName,
        Number(order.total),
        items,
      );
    } else {
      // Currently only 'confirmed' is wired. Branch kept for future events.
      return;
    }

    await sendEmail({ to: email, ...tpl });
  } catch (err) {
    console.error("emailCustomerOrderEvent failed", err);
  }
}
