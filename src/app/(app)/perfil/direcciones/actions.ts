"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCityCenter } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";

export async function addAddressAction(_prev: unknown, formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  const label = String(formData.get("label") ?? "").trim() || "Casa";
  const street = String(formData.get("street") ?? "").trim();
  const number = String(formData.get("number") ?? "").trim();
  const apartment = String(formData.get("apartment") ?? "").trim();
  const neighborhood = String(formData.get("neighborhood") ?? "").trim();
  const reference = String(formData.get("reference") ?? "").trim();
  const citySlug = await getActiveCitySlug();
  const center = await getCityCenter(citySlug);
  const lat = Number(formData.get("lat") ?? center.lat);
  const lng = Number(formData.get("lng") ?? center.lng);
  const is_default = formData.get("is_default") === "on";

  if (!street) return { error: "Ingresá la calle." };

  // Backstop: si las coordenadas quedaron en el centro exacto de la ciudad, el
  // cliente no marcó una ubicación real (el form ya lo bloquea, esto cubre un
  // submit directo). Sin esto, el pedido se cotiza y se entrega en el centro.
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    (Math.abs(lat - center.lat) < 0.0001 && Math.abs(lng - center.lng) < 0.0001)
  ) {
    return { error: "Marcá la ubicación de la dirección en el mapa antes de guardar." };
  }

  if (is_default) {
    const { error: clearError } = await supabase
      .from("addresses")
      .update({ is_default: false })
      .eq("user_id", user.id);
    if (clearError) return { error: clearError.message };
  }

  const { error } = await supabase.from("addresses").insert({
    user_id: user.id,
    label,
    street,
    number: number || null,
    apartment: apartment || null,
    neighborhood: neighborhood || null,
    reference: reference || null,
    location: `SRID=4326;POINT(${lng} ${lat})`,
    is_default,
  });
  if (error) return { error: error.message };

  revalidatePath("/perfil/direcciones");
  return { ok: true } as const;
}

export async function deleteAddressAction(id: string) {
  const supabase = await createClient();
  const { error } = await supabase.from("addresses").delete().eq("id", id);
  if (error) {
    // orders.delivery_address_id referencia esta tabla con NO ACTION, así que
    // una dirección ya usada en un pedido no se puede borrar: la base rechaza
    // el DELETE. Sin este mapeo, el usuario veía el texto crudo de Postgres:
    //   update or delete on table "addresses" violates foreign key constraint
    //   "orders_delivery_address_id_fkey" on table "orders"
    // 23503 = foreign_key_violation.
    if (error.code === "23503") {
      return {
        error:
          "No podemos borrar esta dirección porque la usaste en un pedido. Podés cambiarle el nombre o dejar de usarla.",
      };
    }
    return { error: error.message };
  }
  revalidatePath("/perfil/direcciones");
  return { ok: true } as const;
}

export async function setDefaultAddressAction(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Iniciá sesión." };
  const { error: clearError } = await supabase
    .from("addresses")
    .update({ is_default: false })
    .eq("user_id", user.id);
  if (clearError) return { error: clearError.message };
  const { error } = await supabase
    .from("addresses")
    .update({ is_default: true })
    .eq("id", id)
    .eq("user_id", user.id);
  if (error) return { error: error.message };
  revalidatePath("/perfil/direcciones");
  return { ok: true } as const;
}
