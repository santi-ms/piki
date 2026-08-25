"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { sendEmail } from "@/lib/email/send";
import { businessSubmittedEmail } from "@/lib/email/templates";
import { errorLegible } from "@/lib/errores-legibles";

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
  cuit?: string;
  dni_responsable_url: string;
  city_slug: string;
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
  if (!input.dni_responsable_url) {
    return { error: "Falta la foto del DNI del responsable." };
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
    p_city_slug: input.city_slug,
  });
  if (error) return { error: errorLegible(error, "panel:alta") };
  if (!data || !(data as { slug?: string }).slug) {
    return { error: "No se pudo crear el comercio. Intentá de nuevo." };
  }

  // Fire-and-forget: confirmation email to the business owner + alert to Piki.
  const user = await getCurrentUser();
  if (user?.email) {
    const fullName =
      (user.user_metadata?.full_name as string | undefined) ?? user.email;
    const tpl = businessSubmittedEmail(fullName, input.name);
    void sendEmail({ to: user.email, ...tpl });
  }

  // Alerta interna a Piki para que revisen la solicitud.
  const PIKI_ADMIN_EMAIL = process.env.PIKI_ADMIN_EMAIL ?? "santinomartins539@gmail.com";
  void sendEmail({
    to: PIKI_ADMIN_EMAIL,
    subject: `[Piki] Nuevo comercio para revisar: ${input.name}`,
    html: `
      <p>Se registró un nuevo comercio que requiere revisión:</p>
      <ul>
        <li><strong>Nombre:</strong> ${input.name}</li>
        <li><strong>Responsable:</strong> ${user?.email ?? "—"}</li>
        <li><strong>Teléfono:</strong> ${input.phone}</li>
        <li><strong>Dirección:</strong> ${input.street}${input.number ? ` ${input.number}` : ""}${input.neighborhood ? `, ${input.neighborhood}` : ""}</li>
        <li><strong>CUIT:</strong> ${input.cuit}</li>
      </ul>
      <p>
        <a href="${process.env.NEXT_PUBLIC_SITE_URL ?? "https://piki.ar"}/admin-piki">
          Revisar en el panel →
        </a>
      </p>
    `,
  });

  revalidatePath("/admin", "layout");
  return data as { slug: string };
}
