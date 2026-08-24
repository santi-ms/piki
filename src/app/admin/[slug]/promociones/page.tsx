import { notFound } from "next/navigation";
import { Clock } from "@/components/icons";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { createClient } from "@/lib/supabase/server";
import { qrPath } from "@/lib/qr";
import { CartelQR } from "./cartel-qr";
import { CuponesManager, type CuponDelComercio } from "./cupones-manager";

// El cartel es papel: una vez impreso y pegado en el mostrador, no hay deploy
// que lo corrija. Por eso el QR apunta al dominio de verdad y no a
// NEXT_PUBLIC_SITE_URL, que en un deploy de preview sería la URL del preview
// y dejaría al comercio con cien carteles apuntando a una nada.
const DOMINIO_PUBLICO = "https://piki.ar";

export default async function PromocionesPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const url = `${DOMINIO_PUBLICO}/comercio/${business.slug}`;
  const { d, modulos } = qrPath(url);

  // Con la sesión del dueño, no con la service role: la policy
  // coupons_owner_read ya limita esto a los cupones de sus comercios, así que
  // el filtro de seguridad está en la base y no en que yo me acuerde de poner
  // el .eq() correcto acá.
  const supabase = await createClient();
  const { data: cupones } = await supabase
    .from("coupons")
    .select(
      `id, code, description, type, value, min_order_amount,
       max_uses, max_uses_per_user, uses_count, valid_until, is_active`,
    )
    .eq("business_id", business.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: false });

  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold mb-1">Promociones</h1>
        <p className="text-body-sm text-on-surface-variant">
          Herramientas para que te pidan más.
        </p>
      </div>

      {business.status === "active" ? (
        <div className="space-y-6">
          <CuponesManager
            slug={slug}
            businessId={business.id}
            nombreComercio={business.name}
            cupones={(cupones ?? []) as CuponDelComercio[]}
          />
          <CartelQR
            nombre={business.name}
            url={url}
            qrD={d}
            qrModulos={modulos}
          />
        </div>
      ) : (
        // Sin esto, un comercio en revisión podía imprimir un cartel que lleva
        // a una página que todavía no existe.
        <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center">
          <div className="size-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-4 text-primary">
            <Clock className="size-6" />
          </div>
          <p className="text-headline-md font-bold mb-2">
            Todavía no podés imprimir el cartel
          </p>
          <p className="text-body-md text-on-surface-variant">
            Tu comercio tiene que estar activo en Piki para que el código lleve
            a algún lado. Apenas se active, el cartel aparece acá.
          </p>
        </div>
      )}
    </div>
  );
}
