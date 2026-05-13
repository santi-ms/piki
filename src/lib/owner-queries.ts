import "server-only";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";

export async function getMyBusinesses() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select(
      "id, slug, name, cover_url, status, is_open_now, rating_avg, rating_count",
    )
    .eq("owner_id", user.id)
    .order("name");
  if (error) throw error;
  return data ?? [];
}

export async function getMyBusinessBySlug(slug: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select(
      `id, slug, name, description, cover_url, phone, street, number, city,
       status, is_open_now, accepts_scheduled, commission_rate,
       min_order_amount, avg_prep_time_minutes, rating_avg, rating_count,
       delivery_radius_km`,
    )
    .eq("owner_id", user.id)
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

import type { Database } from "@/lib/supabase/types";
type OrderStatus = Database["public"]["Enums"]["order_status"];

const ACTIVE_STATUSES: OrderStatus[] = [
  "pending_business",
  "preparing",
  "ready_for_pickup",
  "awaiting_rider",
  "picked_up",
  "in_transit",
];

export async function getBusinessOrders(
  businessId: string,
  scope: "active" | "all" = "active",
) {
  const supabase = await createClient();
  let q = supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, delivery_fee, total, distance_km, created_at,
       accepted_at, ready_at, delivered_at, cancelled_at,
       is_scheduled, scheduled_for,
       customer_notes, cash_change_for, delivery_address_snapshot,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       items:order_items ( id, product_name, quantity, unit_price, subtotal )`,
    )
    .eq("business_id", businessId)
    .order("created_at", { ascending: false });
  if (scope === "active") q = q.in("status", ACTIVE_STATUSES);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
}

export async function getBusinessOrderById(
  businessId: string,
  orderId: string,
) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, payment_method, payment_status,
       subtotal, delivery_fee, total, distance_km, created_at,
       accepted_at, ready_at, delivered_at, cancelled_at,
       is_scheduled, scheduled_for,
       customer_notes, cash_change_for, rejection_reason,
       delivery_address_snapshot,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       items:order_items ( id, product_name, quantity, unit_price, subtotal, product_image_url )`,
    )
    .eq("business_id", businessId)
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getBusinessTodayStats(businessId: string) {
  const supabase = await createClient();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const { data, error } = await supabase
    .from("orders")
    .select("status, total, business_payout")
    .eq("business_id", businessId)
    .gte("created_at", today.toISOString());
  if (error) throw error;
  const orders = data ?? [];
  const delivered = orders.filter((o) => o.status === "delivered");
  return {
    totalOrders: orders.length,
    deliveredCount: delivered.length,
    payoutToday: delivered.reduce(
      (acc, o) => acc + Number(o.business_payout ?? 0),
      0,
    ),
    pendingCount: orders.filter((o) =>
      ["pending_business"].includes(o.status as string),
    ).length,
    activeCount: orders.filter((o) =>
      [
        "pending_business",
        "preparing",
        "ready_for_pickup",
        "awaiting_rider",
        "picked_up",
        "in_transit",
      ].includes(o.status as string),
    ).length,
  };
}
