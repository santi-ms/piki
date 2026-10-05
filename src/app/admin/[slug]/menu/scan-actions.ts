"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { comercioSiSoyDueno } from "@/lib/owner-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { rateLimit } from "@/lib/rate-limit";
import {
  scanMenuImages,
  MAX_SCAN_IMAGES,
  type MenuScanImage,
  type ScannedMenu,
} from "@/lib/ai/menu-scan";

// Cada foto llega en base64 desde el navegador, que ya la comprime apuntando
// a ~550KB. Dejamos margen (el cliente puede no alcanzar el objetivo con una
// foto muy detallada) pero acotamos el total para no pasarnos del límite de
// body del server action ni del de Vercel (4.5MB).
const MAX_IMAGE_BASE64_BYTES = 900 * 1024;
const MAX_TOTAL_BASE64_BYTES = 3 * 1024 * 1024;

const ALLOWED_MEDIA = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export type ScanMenuResult =
  | { ok: true; menu: ScannedMenu }
  | { error: string };

/**
 * Lee las fotos de la carta con IA y devuelve el menú propuesto.
 * NO escribe nada en la base — el comercio revisa y confirma después.
 */
export async function scanMenuAction(
  slug: string,
  images: { data: string; mediaType: string }[],
): Promise<ScanMenuResult> {
  // Dueño y no cualquiera del equipo: el escaneo llama a la IA y eso cuesta
  // plata de verdad. El empleado no ve el botón (Menú lo rebota), pero una
  // server action se invoca por POST desde donde sea.
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "Sólo el dueño puede tocar la carta." };

  const user = await getCurrentUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  if (!images?.length) return { error: "Subí al menos una foto de tu carta." };
  if (images.length > MAX_SCAN_IMAGES) {
    return { error: `Podés subir hasta ${MAX_SCAN_IMAGES} fotos por vez.` };
  }

  const clean: MenuScanImage[] = [];
  let totalBytes = 0;
  for (const img of images) {
    if (!ALLOWED_MEDIA.has(img.mediaType)) {
      return { error: "Formato de imagen no soportado." };
    }
    if (!img.data || img.data.length > MAX_IMAGE_BASE64_BYTES) {
      return { error: "Alguna de las fotos es demasiado pesada." };
    }
    totalBytes += img.data.length;
    if (totalBytes > MAX_TOTAL_BASE64_BYTES) {
      return { error: "Las fotos pesan demasiado juntas. Probá con menos." };
    }
    clean.push({
      data: img.data,
      mediaType: img.mediaType as MenuScanImage["mediaType"],
    });
  }

  // Cada escaneo cuesta plata (llamada a la IA). 12 por hora y por comercio
  // alcanza de sobra para cargar una carta con varios intentos, y evita que
  // alguien queme el crédito de la API en un loop.
  const rl = await rateLimit("menu-scan", 12, 3600, business.id);
  if (!rl.ok) {
    return {
      error: "Hiciste muchos escaneos seguidos. Probá de nuevo en un rato.",
    };
  }

  const result = await scanMenuImages(clean);
  if (!result.ok) return { error: result.error };
  if (result.menu.categories.length === 0) {
    return {
      error:
        "No encontramos productos en esas fotos. Asegurate de que se lea la carta completa y con buena luz.",
    };
  }
  return { ok: true, menu: result.menu };
}

export type ImportMenuInput = {
  categories: {
    name: string;
    products: { name: string; description: string | null; price: number }[];
  }[];
};

export type ImportMenuResult =
  /** `ids` son los productos creados, para poder deshacer la importación. */
  | { ok: true; created: number; ids: string[] }
  | { error: string };

/**
 * Crea de una los productos revisados por el comercio. Reutiliza las
 * categorías que ya existan (match por nombre, sin distinguir mayúsculas)
 * en vez de duplicarlas.
 */
export async function importScannedMenuAction(
  slug: string,
  input: ImportMenuInput,
): Promise<ImportMenuResult> {
  // Dueño y no cualquiera del equipo: el escaneo llama a la IA y eso cuesta
  // plata de verdad. El empleado no ve el botón (Menú lo rebota), pero una
  // server action se invoca por POST desde donde sea.
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "Sólo el dueño puede tocar la carta." };

  const categories = (input.categories ?? []).filter(
    (c) => c.products?.length > 0,
  );
  if (categories.length === 0) {
    return { error: "No seleccionaste ningún producto para importar." };
  }
  const totalProducts = categories.reduce((a, c) => a + c.products.length, 0);
  if (totalProducts > 300) {
    return { error: "Demasiados productos en una sola importación." };
  }
  for (const cat of categories) {
    for (const p of cat.products) {
      if (!p.name?.trim()) return { error: "Hay un producto sin nombre." };
      if (!Number.isFinite(p.price) || p.price <= 0) {
        return { error: `Revisá el precio de "${p.name}".` };
      }
    }
  }

  const supabase = await createClient();

  // Categorías existentes → para no duplicar "Pizzas" si ya la tenían.
  const { data: existingCats, error: catErr } = await supabase
    .from("product_categories")
    .select("id, name, display_order")
    .eq("business_id", business.id);
  if (catErr) return { error: catErr.message };

  const byName = new Map(
    (existingCats ?? []).map((c) => [c.name.trim().toLowerCase(), c.id]),
  );
  let nextCatOrder =
    Math.max(0, ...(existingCats ?? []).map((c) => c.display_order ?? 0)) + 1;

  // Orden inicial de los productos nuevos: después de los que ya existen.
  const { data: lastProduct } = await supabase
    .from("products")
    .select("display_order")
    .eq("business_id", business.id)
    .order("display_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  let nextProductOrder = (lastProduct?.display_order ?? 0) + 1;

  const rows: {
    business_id: string;
    product_category_id: string | null;
    name: string;
    description: string | null;
    price: number;
    base_price: number;
    is_available: boolean;
    display_order: number;
  }[] = [];

  for (const cat of categories) {
    const key = cat.name.trim().toLowerCase();
    let categoryId = byName.get(key) ?? null;
    if (!categoryId) {
      const { data: newCat, error: newCatErr } = await supabase
        .from("product_categories")
        .insert({
          business_id: business.id,
          name: cat.name.trim(),
          display_order: nextCatOrder++,
          is_active: true,
        })
        .select("id")
        .single();
      if (newCatErr) return { error: newCatErr.message };
      categoryId = newCat.id;
      byName.set(key, categoryId);
    }
    for (const p of cat.products) {
      rows.push({
        business_id: business.id,
        product_category_id: categoryId,
        name: p.name.trim(),
        description: p.description?.trim() || null,
        // El precio de la carta escaneada es el del comercio; la base calcula
        // el que ve el cliente.
        price: p.price,
        base_price: p.price,
        is_available: true,
        display_order: nextProductOrder++,
      });
    }
  }

  // .select("id") para poder deshacer: sin los ids, el comercio que escanea la
  // carta dos veces —cosa que pasa, porque la primera vez no está seguro de que
  // haya salido— se queda con todo duplicado y sin forma de volver atrás salvo
  // borrando producto por producto.
  const { data: creados, error: insErr } = await supabase
    .from("products")
    .insert(rows)
    .select("id");
  if (insErr) return { error: insErr.message };

  revalidatePath(`/admin/${slug}/menu`);
  revalidatePath(`/comercio/${slug}`);
  return {
    ok: true,
    created: rows.length,
    ids: (creados ?? []).map((r) => r.id),
  };
}

/**
 * Deshace una importación: borra los productos que acaba de crear.
 *
 * Sólo los que vinieron en la respuesta de la importación, y sólo si siguen
 * siendo de este comercio — así un id inventado no borra nada ajeno. Las
 * categorías que se hayan creado quedan: están vacías y no molestan, y si el
 * comercio las tenía de antes borrarlas sería peor.
 */
export async function deshacerImportacionAction(
  slug: string,
  ids: string[],
): Promise<{ ok: true; borrados: number } | { error: string }> {
  // Dueño y no cualquiera del equipo: el escaneo llama a la IA y eso cuesta
  // plata de verdad. El empleado no ve el botón (Menú lo rebota), pero una
  // server action se invoca por POST desde donde sea.
  const business = await comercioSiSoyDueno(slug);
  if (!business) return { error: "Sólo el dueño puede tocar la carta." };
  if (!Array.isArray(ids) || ids.length === 0) {
    return { error: "No hay nada que deshacer." };
  }
  if (ids.length > 300) return { error: "Demasiados productos." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("products")
    .delete()
    .in("id", ids)
    .eq("business_id", business.id)
    .select("id");
  if (error) return { error: error.message };

  revalidatePath(`/admin/${slug}/menu`);
  revalidatePath(`/comercio/${slug}`);
  return { ok: true, borrados: (data ?? []).length };
}
