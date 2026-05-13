import { notFound } from "next/navigation";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { createClient } from "@/lib/supabase/server";
import { SettingsForm } from "./settings-form";
import { HoursForm } from "./hours-form";

export default async function SettingsPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const supabase = await createClient();
  const { data: hours } = await supabase
    .from("business_hours")
    .select("day_of_week, opens_at, closes_at, is_closed")
    .eq("business_id", business.id);

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-headline-lg font-bold mb-1">Configuración</h1>
        <p className="text-body-sm text-on-surface-variant">
          Cómo te ven los clientes en Piki.
        </p>
      </div>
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
          delivery_radius_km: business.delivery_radius_km,
        }}
      />
      <HoursForm
        slug={slug}
        businessId={business.id}
        initial={hours ?? []}
      />
    </div>
  );
}
