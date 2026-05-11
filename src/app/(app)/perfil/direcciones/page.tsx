import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronRight, MapPin } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getMyAddresses } from "@/lib/queries";
import { AddressList } from "./address-list";
import { AddAddressForm } from "./add-address-form";

export default async function DireccionesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/iniciar-sesion?next=/perfil/direcciones");

  const addresses = await getMyAddresses();

  return (
    <div className="px-4 md:px-12 py-8 max-w-2xl mx-auto">
      <Link
        href="/perfil"
        className="inline-flex items-center text-body-sm text-on-surface-variant mb-4"
      >
        <ChevronRight className="size-4 rotate-180" />
        Volver al perfil
      </Link>
      <h1 className="text-headline-lg font-bold mb-1 flex items-center gap-2">
        <MapPin className="size-6 text-primary" />
        Mis direcciones
      </h1>
      <p className="text-body-sm text-on-surface-variant mb-6">
        Tus direcciones se usan al hacer un pedido. Marcá una como predeterminada
        para que aparezca primero.
      </p>

      <AddressList addresses={addresses} />

      <div className="mt-8">
        <h2 className="text-headline-md font-bold mb-3">Agregar dirección</h2>
        <AddAddressForm hasAny={addresses.length > 0} />
      </div>
    </div>
  );
}
