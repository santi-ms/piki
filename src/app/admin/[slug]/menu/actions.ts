"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorLegible } from "@/lib/errores-legibles";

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
  if (error) return { error: errorLegible(error, "panel:menu") };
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
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteCategoryAction(slug: string, categoryId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_categories")
    .delete()
    .eq("id", categoryId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

// ===== Products =====
export type ProductInput = {
  name: string;
  description?: string;
  price: number;
  /** Precio anterior para mostrar la promo tachada. null = sin promo. */
  compare_at_price?: number | null;
  image_url?: string;
  image_thumb_url?: string | null;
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
  const { data, error } = await supabase
    .from("products")
    .insert({
      business_id: businessId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      // El precio que cargó el comercio va en base_*; price lo recalcula la base
      // (con el recargo, si el comercio lo tiene) y acá sólo hace falta para
      // que el insert sea válido.
      price: input.price,
      compare_at_price: input.compare_at_price ?? null,
      base_price: input.price,
      base_compare_at_price: input.compare_at_price ?? null,
      image_url: input.image_url?.trim() || null,
      image_thumb_url: input.image_thumb_url?.trim() || null,
      product_category_id: input.product_category_id ?? null,
      is_available: true,
      display_order: nextOrder,
    })
    .select("id")
    .single();
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true, id: data.id } as const;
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
      // Se escribe el precio DEL COMERCIO. El que ve el cliente lo calcula la
      // base (products_precio_cliente). Escribir `price` de frente confundía
      // "cambió el precio" con "tipeó justo el que el cliente ya veía": con
      // recargo del 10%, subir un producto de $1.000 a $1.100 no se guardaba.
      base_price: input.price,
      base_compare_at_price: input.compare_at_price ?? null,
      image_url: input.image_url?.trim() || null,
      image_thumb_url: input.image_thumb_url?.trim() || null,
      product_category_id: input.product_category_id ?? null,
    })
    .eq("id", productId);
  if (error) return { error: errorLegible(error, "panel:menu") };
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
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteProductAction(slug: string, productId: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("products").delete().eq("id", productId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

// ===== Opciones / variantes (grupos reutilizables + asignación a productos) =====
export type OptionInput = { name: string; price_delta: number };
export type ProductGroupLink = {
  group_id: string;
  min_select: number;
  max_select: number;
};

export async function createOptionGroupAction(
  slug: string,
  businessId: string,
  name: string,
) {
  if (!name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { data: maxOrder } = await supabase
    .from("product_option_groups")
    .select("display_order")
    .eq("business_id", businessId)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { data, error } = await supabase
    .from("product_option_groups")
    .insert({
      business_id: businessId,
      name: name.trim(),
      display_order: (maxOrder?.display_order ?? 0) + 1,
    })
    .select("id")
    .single();
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true, id: data.id } as const;
}

export async function createOptionGroupWithOptionsAction(
  slug: string,
  businessId: string,
  name: string,
  opciones: { name: string; price_delta: number }[],
) {
  // Crear el grupo y sus opciones en la MISMA transacción. Con dos llamadas
  // —crear el grupo, después cargarle las opciones— un fallo en la segunda
  // deja un grupo vacío, y un grupo vacío asignado como obligatorio deja el
  // producto imposible de pedir: el botón "Agregar" del cliente exige cumplir
  // el mínimo de cada grupo, y en uno sin opciones no se puede cumplir nunca.
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "crear_grupo_de_opciones" as never,
    {
      p_business_id: businessId,
      p_nombre: name,
      p_opciones: opciones.map((o) => ({
        name: o.name,
        price_delta: Number.isFinite(o.price_delta) ? o.price_delta : 0,
      })),
    } as never,
  );
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true, id: data as unknown as string } as const;
}

export async function renameOptionGroupAction(
  slug: string,
  groupId: string,
  name: string,
) {
  if (!name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_option_groups")
    .update({ name: name.trim() })
    .eq("id", groupId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteOptionGroupAction(slug: string, groupId: string) {
  const supabase = await createClient();
  // ON DELETE CASCADE borra sus opciones y sus asignaciones a productos.
  const { error } = await supabase
    .from("product_option_groups")
    .delete()
    .eq("id", groupId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function createOptionAction(
  slug: string,
  groupId: string,
  input: OptionInput,
) {
  if (!input.name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { data: maxOrder } = await supabase
    .from("product_options")
    .select("display_order")
    .eq("group_id", groupId)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const { error } = await supabase.from("product_options").insert({
    group_id: groupId,
    name: input.name.trim(),
    price_delta: Number.isFinite(input.price_delta) ? input.price_delta : 0,
    base_price_delta: Number.isFinite(input.price_delta) ? input.price_delta : 0,
    display_order: (maxOrder?.display_order ?? 0) + 1,
  });
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function updateOptionAction(
  slug: string,
  optionId: string,
  input: { name: string; price_delta: number; is_available: boolean },
) {
  if (!input.name.trim()) return { error: "Ingresá un nombre." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_options")
    .update({
      name: input.name.trim(),
      // Precio del comercio; el del cliente lo calcula la base. Ver
      // updateProductAction.
      base_price_delta: Number.isFinite(input.price_delta) ? input.price_delta : 0,
      is_available: input.is_available,
    })
    .eq("id", optionId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

export async function deleteOptionAction(slug: string, optionId: string) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("product_options")
    .delete()
    .eq("id", optionId);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

// Reemplaza las asignaciones de grupos de un producto (los grupos que aplican
// y su min/max). Borra las actuales y pone las nuevas.
export async function setProductOptionGroupsAction(
  slug: string,
  productId: string,
  links: ProductGroupLink[],
) {
  // Por RPC y no con dos llamadas sueltas: el borrado y el alta viven en la
  // MISMA transacción. Antes eran un DELETE y después un INSERT, así que si el
  // segundo fallaba el producto quedaba sin sus grupos de opciones — una pizza
  // sin tamaños, que el cliente puede pedir sin elegir y que le llega al
  // comercio sin saber cuál preparar. La función además comprueba que los
  // grupos sean del mismo comercio.
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_product_option_groups" as never, {
    p_product_id: productId,
    p_links: links.map((l) => ({
      group_id: l.group_id,
      min_select: l.min_select,
      max_select: l.max_select,
    })),
  } as never);
  if (error) return { error: errorLegible(error, "panel:menu") };
  guard(slug);
  return { ok: true } as const;
}

// ===== Aumento de precios por porcentaje =====

export type BulkPriceInput = {
  /** null = todo el menú. */
  categoryId: string | null;
  /** Positivo aumenta, negativo baja. */
  percent: number;
  /** 1 = sin redondear. Sólo 1, 10, 50 o 100. */
  roundTo: number;
};

export type BulkPriceResult = { ok: true; updated: number } | { error: string };

// La cuenta la hace la base (business_bulk_update_prices, migración 124) y no
// este action: son 120 productos o más y así va en un solo viaje y de forma
// atómica. Acá sólo se validan los datos para dar un error entendible antes de
// molestar a la base — los mismos límites están replicados allá, que es donde
// de verdad se hacen cumplir.
export async function bulkPriceUpdateAction(
  slug: string,
  businessId: string,
  input: BulkPriceInput,
): Promise<BulkPriceResult> {
  if (!Number.isFinite(input.percent) || input.percent === 0) {
    return { error: "Poné un porcentaje distinto de cero." };
  }
  if (input.percent < -90 || input.percent > 200) {
    return { error: "El porcentaje tiene que estar entre -90 y 200." };
  }
  if (![1, 10, 50, 100].includes(input.roundTo)) {
    return { error: "Redondeo no válido." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    "business_bulk_update_prices" as never,
    {
      p_business_id: businessId,
      p_category_id: input.categoryId,
      p_percent: input.percent,
      p_round_to: input.roundTo,
    } as never,
  );
  if (error) return { error: errorLegible(error, "panel:menu") };

  guard(slug);
  return { ok: true, updated: Number(data ?? 0) };
}
