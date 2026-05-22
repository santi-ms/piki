"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { sendEmail } from "@/lib/email/send";
import { businessSubmittedEmail } from "@/lib/email/templates";

export type CreateBusinessInput = {
  name: string;
  phone: string;
  category_slug: string;
  street: string;
  number?: string;
  neighborhood?: string;
  description?: string;
  lat: number;
  lng: number;
  cuit: string;
  dni_responsable_url: string;
};

export async function createBusinessAction(input: CreateBusinessInput) {
  if (!input.name || !input.phone || !input.category_slug || !input.street) {
    return { error: "Completá nombre, teléfono, categoría y dirección." };
  }
  if (
    typeof input.lat !== "number" ||
    typeof input.lng !== "number" ||
    Number.isNaN(input.lat) ||
    Number.isNaN(input.lng)
  ) {
    return { error: "Marcá la ubicación de tu local en el mapa." };
  }
  if (!input.cuit || !input.dni_responsable_url) {
    return { error: "Falta el CUIT o la foto del DNI." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("register_as_business", {
    p_name: input.name,
    p_phone: input.phone,
    p_category_slug: input.category_slug,
    p_street: input.street,
    p_number: input.number,
    p_neighborhood: input.neighborhood,
    p_description: input.description,
    p_lat: input.lat,
    p_lng: input.lng,
    p_cuit: input.cuit,
    p_dni_responsable_url: input.dni_responsable_url,
  });
  if (error) return { error: error.message };

  // Fire-and-forget: confirmation email. We already have the session user,
  // so no extra RPC needed for the email lookup.
  const user = await getCurrentUser();
  if (user?.email) {
    const fullName =
      (user.user_metadata?.full_name as string | undefined) ?? user.email;
    const tpl = businessSubmittedEmail(fullName, input.name);
    void sendEmail({ to: user.email, ...tpl });
  }

  revalidatePath("/admin", "layout");
  return data as { slug: string };
}
