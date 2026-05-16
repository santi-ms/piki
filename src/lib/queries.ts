import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";

export const OBERA_CENTER = { lat: -27.4878, lng: -55.1199 };

// Categorías casi nunca cambian (las edita el admin manualmente).
// Cacheamos 10 min para que /inicio no pegue a la DB en cada visita.
export const getCategories = unstable_cache(
  async () => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("categories")
      .select("id, slug, name, icon, display_order")
      .eq("is_active", true)
      .order("display_order");
    if (error) throw error;
    return data;
  },
  ["piki-categories"],
  { revalidate: 600, tags: ["categories"] },
);

export async function getBusinesses(opts: {
  categorySlug?: string;
} = {}) {
  const supabase = await createClient();

  let categoryId: string | undefined;
  if (opts.categorySlug) {
    const { data: cat } = await supabase
      .from("categories")
      .select("id")
      .eq("slug", opts.categorySlug)
      .maybeSingle();
    if (!cat) return [];
    categoryId = cat.id;
  }

  let query = supabase
    .from("businesses")
    .select(
      `
      id, slug, name, description, cover_url, logo_url,
      avg_prep_time_minutes, min_order_amount, rating_avg, rating_count,
      is_open_now, status,
      category:categories ( slug, name )
    `,
    )
    .eq("status", "active")
    .order("rating_avg", { ascending: false, nullsFirst: false });

  if (categoryId) query = query.eq("category_id", categoryId);

  const { data, error } = await query;
  if (error) throw error;
  const businesses = data ?? [];
  if (businesses.length === 0) return [];

  // Enrich each comercio with a small set of product keywords so the
  // client-side searchbox can match by product ("hamburguesa", "ibuprofeno")
  // and not only by comercio name. We cap at 20 products per comercio to
  // keep the payload small.
  const ids = businesses.map((b) => b.id);
  const { data: products } = await supabase
    .from("products")
    .select("business_id, name")
    .in("business_id", ids)
    .eq("is_available", true)
    .order("display_order")
    .limit(20 * ids.length);

  const productsByBiz = new Map<string, string[]>();
  for (const p of products ?? []) {
    const arr = productsByBiz.get(p.business_id) ?? [];
    if (arr.length < 20) arr.push(p.name);
    productsByBiz.set(p.business_id, arr);
  }

  return businesses.map((b) => ({
    ...b,
    product_keywords: productsByBiz.get(b.id) ?? [],
  }));
}

export async function getBusinessBySlug(slug: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("businesses")
    .select(
      `
      id, slug, name, description, cover_url, logo_url, phone,
      street, number, city, neighborhood,
      avg_prep_time_minutes, min_order_amount, rating_avg, rating_count,
      is_open_now, status,
      category:categories ( slug, name )
    `,
    )
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyAddresses() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("addresses")
    .select(
      "id, label, street, number, apartment, neighborhood, reference, is_default",
    )
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function getMyOrders() {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, payment_method, payment_status,
      subtotal, delivery_fee, total, distance_km,
      created_at, delivered_at, cancelled_at, customer_notes,
      business:businesses ( id, slug, name, cover_url ),
      items:order_items ( id, product_id, product_name, quantity, unit_price, product_image_url )
    `,
    )
    .eq("customer_id", user.id)
    .order("created_at", { ascending: false })
    // Sin tope esto trae todo el historial — un cliente activo en un año
    // tiene cientos de pedidos. La página /pedidos muestra los recientes,
    // hacemos paginación más adelante si se justifica.
    .limit(30);
  if (error) throw error;
  return data ?? [];
}

export async function getMyOrderRating(orderId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ratings")
    .select("id, business_stars, business_comment, created_at")
    .eq("order_id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getMyOrder(orderId: string) {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      `
      id, order_number, status, payment_method, payment_status,
      subtotal, delivery_fee, total, discount, distance_km, customer_notes,
      cash_change_for, delivery_address_snapshot, rider_id,
      is_scheduled, scheduled_for, extra_prep_minutes,
      created_at, accepted_at, ready_at, picked_up_at, delivered_at, cancelled_at,
      rider_arrived_at_business_at,
      business:businesses ( id, slug, name, phone, cover_url, avg_prep_time_minutes ),
      rider:riders ( id, vehicle_type, vehicle_plate, rating_avg,
        user:profiles!riders_user_id_fkey ( full_name, avatar_url )
      ),
      items:order_items ( id, product_id, product_name, quantity, unit_price, subtotal, product_image_url )
    `,
    )
    .eq("id", orderId)
    .eq("customer_id", user.id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getBusinessMenu(businessId: string) {
  const supabase = await createClient();
  const [{ data: cats, error: ce }, { data: prods, error: pe }] =
    await Promise.all([
      supabase
        .from("product_categories")
        .select("id, name, display_order")
        .eq("business_id", businessId)
        .eq("is_active", true)
        .order("display_order"),
      supabase
        .from("products")
        .select(
          "id, product_category_id, name, description, price, image_url, is_available, display_order",
        )
        .eq("business_id", businessId)
        .eq("is_available", true)
        .order("display_order"),
    ]);
  if (ce) throw ce;
  if (pe) throw pe;
  return {
    categories: cats ?? [],
    products: prods ?? [],
  };
}
