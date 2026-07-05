"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const guard = (slug: string) => {
  revalidatePath(`/admin/${slug}/menu`);
  revalidatePath(`/comercio/${slug}`);
};

// ===== Product categories =====
export async function createCategoryAction(
  slug: string,
  businessId: string,
  name: string,
) {
  if (!name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { data: maxOrder } = await supabase
    .from("product_categories")
    .select("display_order")
    .eq("business_id", businessId)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (maxOrder?.display_order ?? 0) + 1;
  const { error } = await supabase
    .from("product_categories")
    .insert({
      business_id: businessId,
      name: name.trim(),
      display_order: nextOrder,
      is_active: true,
    });
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

export async function renameCategoryAction(
  slug: string,
  categoryId: string,
  name: string,
) {
  if (!name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_categories")
    .update({ name: name.trim() })
    .eq("id", categoryId);
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteCategoryAction(slug: string, categoryId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_categories")
    .delete()
    .eq("id", categoryId);
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

// ===== Products =====
export type ProductInput = {
  name: string;
  description?: string;
  price: number;
  image_url?: string;
  product_category_id?: string | null;
};

export async function createProductAction(
  slug: string,
  businessId: string,
  input: ProductInput,
) {
  if (!input.name.trim()) return { error: "Ingresá un nombre." };
  if (!Number.isFinite(input.price) || input.price <= 0) {
    return { error: "Precio inválido." };
  }
  const supabase = await createClient();
  const { data: maxOrder } = await supabase
    .from("products")
    .select("display_order")
    .eq("business_id", businessId)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = (maxOrder?.display_order ?? 0) + 1;
  const { error } = await supabase.from("products").insert({
    business_id: businessId,
    name: input.name.trim(),
    description: input.description?.trim() || null,
    price: input.price,
    image_url: input.image_url?.trim() || null,
    product_category_id: input.product_category_id ?? null,
    is_available: true,
    display_order: nextOrder,
  });
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

export async function updateProductAction(
  slug: string,
  productId: string,
  input: ProductInput,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({
      name: input.name.trim(),
      description: input.description?.trim() || null,
      price: input.price,
      image_url: input.image_url?.trim() || null,
      product_category_id: input.product_category_id ?? null,
    })
    .eq("id", productId);
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

export async function toggleProductAvailableAction(
  slug: string,
  productId: string,
  isAvailable: boolean,
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_available: isAvailable })
    .eq("id", productId);
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteProductAction(slug: string, productId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) return { error: error.message };
  guard(slug);
  return { ok: true } as const;
}
