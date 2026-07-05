import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, MapPin } from "@/components/icons";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyAddresses } from "@/lib/queries";
import { AddressList } from "./address-list";
import { AddAddressForm } from "./add-address-form";

export default async function DireccionesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/direcciones");

  const addresses = await getMyAddresses();

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-5 pb-10">
      <div className="flex items-center gap-3 mb-5 animate-fade-up">
        <Link
          href="/perfil"
          aria-label="Volver al perfil"
          className="size-10 rounded-full bg-surface-container flex items-center justify-center shrink-0"
        >
          <ArrowLeft className="size-5 text-on-surface" />
        </Link>
        <div>
          <h1 className="text-headline-md font-black text-on-surface leading-tight">Mis direcciones</h1>
          <p className="text-label-md text-on-surface-variant">
            {addresses.length > 0
              ? `${addresses.length} ${addresses.length === 1 ? "dirección guardada" : "direcciones guardadas"}`
              : "Agregá tu primera dirección"}
          </p>
        </div>
      </div>

      <AddressList addresses={addresses} />

      <div
        className="mt-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card animate-slide-up"
        style={{ animationDelay: "120ms" }}
      >
        <h2 className="text-body-md font-bold text-on-surface mb-4 flex items-center gap-2">
          <MapPin className="size-4 text-primary" />
          Agregar dirección
        </h2>
        <AddAddressForm hasAny={addresses.length > 0} />
      </div>
    </div>
  );
}
