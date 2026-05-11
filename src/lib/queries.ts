import "server-only";
import { createClient } from "@/lib/supabase/server";

export async function getCategories() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("categories")
    .select("id, slug, name, icon, display_order")
    .eq("is_active", true)
    .order("display_order");
  if (error) throw error;
  return data;
}

export async function getBusinesses(opts: { categorySlug?: string } = {}) {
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
  return data ?? [];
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
