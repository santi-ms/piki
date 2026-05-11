import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getMyRider() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("riders")
    .select(
      "id, dni, vehicle_type, vehicle_plate, status, availability, total_deliveries, rating_avg, rating_count",
    )
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAvailablePickups() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, total, distance_km, delivery_fee,
       created_at, ready_at, delivery_address_snapshot,
       business:businesses ( name, slug, street, number, city, phone )`,
    )
    .eq("status", "awaiting_rider")
    .is("rider_id", null)
    .order("ready_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getMyActiveDeliveries(riderId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, total, distance_km, delivery_fee,
       picked_up_at, created_at,
       business:businesses ( name, slug, street, number )`,
    )
    .eq("rider_id", riderId)
    .in("status", ["picked_up", "in_transit"])
    .order("picked_up_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function getRiderOrder(orderId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data, error } = await supabase
    .from("orders")
    .select(
      `id, order_number, status, total, delivery_fee, distance_km,
       payment_method, payment_status, customer_notes, cash_change_for,
       created_at, ready_at, picked_up_at, delivered_at,
       delivery_address_snapshot, rider_id,
       customer:profiles!orders_customer_id_fkey ( full_name, phone ),
       business:businesses ( name, slug, street, number, phone, city ),
       items:order_items ( id, product_name, quantity )`,
    )
    .eq("id", orderId)
    .maybeSingle();
  if (error) throw error;
  return data;
}
