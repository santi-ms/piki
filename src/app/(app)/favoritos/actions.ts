"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

// Las tres pantallas donde se ve un corazón. Antes acá decía
// revalidatePath("/comercio") a secas, que no es ninguna ruta real —la real es
// dinámica, /comercio/[slug]— así que no revalidaba nada; y /inicio, que es
// donde más corazones hay, no estaba en la lista. Resultado: marcabas un
// favorito, volvías al inicio y el corazón aparecía vacío. El favorito SÍ se
// había guardado, pero la pantalla mostraba la versión cacheada de antes y
// parecía que la acción había fallado.
function revalidarPantallasConCorazon() {
  revalidatePath("/favoritos");
  revalidatePath("/inicio");
  revalidatePath("/comercio/[slug]", "page");
}

export async function toggleFavoriteAction(businessId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Iniciá sesión." };

  const { data: existing } = await supabase
    .from("favorites")
    .select("user_id")
    .eq("user_id", user.id)
    .eq("business_id", businessId)
    .maybeSingle();

  if (existing) {
    const { error } = await supabase
      .from("favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("business_id", businessId);
    if (error) return { error: error.message };
    revalidarPantallasConCorazon();
    return { isFavorite: false } as const;
  } else {
    const { error } = await supabase
      .from("favorites")
      .insert({ user_id: user.id, business_id: businessId });
    if (error) return { error: error.message };
    revalidarPantallasConCorazon();
    return { isFavorite: true } as const;
  }
}
