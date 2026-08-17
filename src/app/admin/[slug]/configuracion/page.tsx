import { notFound } from "next/navigation";
import { getMyBusinessBySlug, getMyBusinesses } from "@/lib/owner-queries";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { SucursalesCard } from "../../_components/sucursales-card";
import { SettingsForm } from "./settings-form";
import { HoursForm } from "./hours-form";
import { MPConnect } from "./mp-connect";

export default async function SettingsPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const supabase = await createClient();
  const admin = getAdminClient();
  const sucursales = await getMyBusinesses();
  const [{ data: hours }, { data: mpData }] = await Promise.all([
    supabase
      .from("business_hours")
      .select("day_of_week, opens_at, closes_at, is_closed")
      .eq("business_id", business.id),
    admin
      .from("businesses")
      .select("mp_user_id, settles_via_platform")
      .eq("id", business.id)
      .maybeSingle(),
  ]);

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-headline-lg font-bold mb-1">Configuración</h1>
        <p className="text-body-sm text-on-surface-variant">
          Cómo te ven los clientes en Piki.
        </p>
      </div>
      {/* Títulos de sección: la página era una sola columna de tarjetas sin
          nombre y encontrar "horarios" obligaba a scrollear reconociendo
          formularios por su pinta. Cuatro grupos con nombre se escanean. */}
      <SectionTitle>Cobros</SectionTitle>
      <MPConnect
        businessId={business.id}
        mpUserId={(mpData as { mp_user_id?: number | null } | null)?.mp_user_id ?? null}
        settlesViaPlatform={
          (mpData as { settles_via_platform?: boolean } | null)?.settles_via_platform ?? false
        }
      />
      <SectionTitle>Tu local</SectionTitle>
      <SettingsForm
        slug={slug}
        business={{
          id: business.id,
          description: business.description ?? "",
          phone: business.phone ?? "",
          street: business.street ?? "",
          number: business.number ?? "",
          neighborhood: business.neighborhood ?? "",
          lat: business.lat,
          lng: business.lng,
          min_order_amount: business.min_order_amount,
          avg_prep_time_minutes: business.avg_prep_time_minutes,
          cover_url: business.cover_url ?? "",
          accepts_scheduled: business.accepts_scheduled ?? false,
          accepts_cash: business.accepts_cash ?? true,
          delivery_radius_km: business.delivery_radius_km,
          return_policy: business.return_policy ?? "",
        }}
      />
      <SectionTitle>Horarios</SectionTitle>
      <HoursForm
        slug={slug}
        businessId={business.id}
        initial={hours ?? []}
      />
      <SectionTitle>Sucursales</SectionTitle>
      <SucursalesCard sucursales={sucursales} currentSlug={slug} />
    </div>
  );
}

// mt mayor que el space-y del contenedor: el título se pega a su tarjeta y se
// despega de la anterior, que es lo que hace leer al grupo como grupo.
function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-label-md font-bold uppercase tracking-wider text-on-surface-variant mt-8 first:mt-0 -mb-3">
      {children}
    </h2>
  );
}
