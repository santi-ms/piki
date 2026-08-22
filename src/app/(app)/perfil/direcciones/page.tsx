import { redirect } from "next/navigation";
import { MapPin } from "@/components/icons";
import { PageHeader } from "@/components/ui/page-header";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyAddresses, getCityCenter } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { AddressList } from "./address-list";
import { AddAddressForm } from "./add-address-form";

export default async function DireccionesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/direcciones");

  const citySlug = await getActiveCitySlug();
  const [addresses, cityCenter] = await Promise.all([
    getMyAddresses(),
    getCityCenter(citySlug),
  ]);

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-10">
      <PageHeader
        backHref="/perfil"
        backLabel="Volver al perfil"
        title="Mis direcciones"
        subtitle={
          addresses.length > 0
            ? `${addresses.length} ${
                addresses.length === 1
                  ? "dirección guardada"
                  : "direcciones guardadas"
              }`
            : "Agregá tu primera dirección"
        }
      />

      <AddressList addresses={addresses} />

      <div
        className="mt-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card animate-slide-up"
        style={{ animationDelay: "120ms" }}
      >
        <h2 className="text-body-md font-bold text-on-surface mb-4 flex items-center gap-2">
          <MapPin className="size-4 text-primary" />
          Agregar dirección
        </h2>
        <AddAddressForm
          hasAny={addresses.length > 0}
          defaultLat={cityCenter.lat}
          defaultLng={cityCenter.lng}
          cityName={cityCenter.name}
        />
      </div>
    </div>
  );
}
