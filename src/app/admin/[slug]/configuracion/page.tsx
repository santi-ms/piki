import { soloDueno, getMyBusinesses } from "@/lib/owner-queries";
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
  // Con la ubicación: es la única pantalla que dibuja el mapa del local.
  const business = await soloDueno(slug, { withLocation: true });

  const supabase = await createClient();
  const admin = getAdminClient();
  // Cada await en serie es un viaje más a la base antes de pintar nada; las
  // tres consultas no dependen entre sí, así que van juntas.
  const [sucursales, { data: hours }, { data: mpData }] = await Promise.all([
    getMyBusinesses(),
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
    // En desktop la página deja de ser la columna del celular estirada: los
    // bloques cortos (Cobros y Sucursales) comparten fila, y "Tu local" —el
    // formulario largo— se abre a dos columnas adentro. max-w-2xl solo en
    // pantallas chicas.
    <div className="px-4 md:px-8 py-6 max-w-2xl lg:max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold mb-1">Configuración</h1>
        <p className="text-body-sm text-on-surface-variant">
          Cómo te ven los clientes en Piki.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <SectionTitle>Cobros</SectionTitle>
          <MPConnect
            businessId={business.id}
            mpUserId={(mpData as { mp_user_id?: number | null } | null)?.mp_user_id ?? null}
            settlesViaPlatform={
              (mpData as { settles_via_platform?: boolean } | null)?.settles_via_platform ?? false
            }
          />
        </section>
        <section className="space-y-3">
          <SectionTitle>Sucursales</SectionTitle>
          <SucursalesCard sucursales={sucursales} currentSlug={slug} />
        </section>
        <section className="space-y-3 lg:col-span-2">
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
          solo_encargo: business.solo_encargo ?? false,
          // Postgres devuelve "21:00:00"; el <input type="time"> quiere "21:00".
          entrega_desde: business.entrega_desde
            ? String(business.entrega_desde).slice(0, 5)
            : null,
          accepts_cash: business.accepts_cash ?? true,
          delivery_radius_km: business.delivery_radius_km,
          return_policy: business.return_policy ?? "",
            }}
          />
        </section>
        <section className="space-y-3 lg:col-span-2">
          <SectionTitle>Horarios</SectionTitle>
          <HoursForm
            slug={slug}
            businessId={business.id}
            initial={hours ?? []}
          />
        </section>
      </div>
    </div>
  );
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="text-label-md font-semibold uppercase tracking-wide text-on-surface-variant">
      {children}
    </h2>
  );
}
