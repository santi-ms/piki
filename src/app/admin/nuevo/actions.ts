"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function createBusinessAction(_prev: unknown, formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const category_slug = String(formData.get("category_slug") ?? "");
  const street = String(formData.get("street") ?? "").trim();
  const number = String(formData.get("number") ?? "").trim();
  const neighborhood = String(formData.get("neighborhood") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim();

  if (!name || !phone || !category_slug || !street) {
    return { error: "Completá nombre, teléfono, categoría y dirección." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_as_business", {
    p_name: name,
    p_phone: phone,
    p_category_slug: category_slug,
    p_street: street,
    p_number: number || undefined,
    p_neighborhood: neighborhood || undefined,
    p_description: description || undefined,
  });
  if (error) return { error: error.message };

  revalidatePath("/admin", "layout");
  redirect(`/admin/${(data as { slug: string }).slug}`);
}
