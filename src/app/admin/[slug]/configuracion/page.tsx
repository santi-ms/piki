import { notFound } from "next/navigation";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-1">Configuración</h1>
      <p className="text-body-sm text-on-surface-variant mb-5">
        Cómo te ven los clientes en Piki.
      </p>
      <SettingsForm
        slug={slug}
        business={{
          id: business.id,
          description: business.description ?? "",
          phone: business.phone ?? "",
          min_order_amount: business.min_order_amount,
          avg_prep_time_minutes: business.avg_prep_time_minutes,
          cover_url: business.cover_url ?? "",
          accepts_scheduled: business.accepts_scheduled ?? false,
          delivery_radius_km: business.delivery_radius_km,
        }}
      />
    </div>
  );
}
