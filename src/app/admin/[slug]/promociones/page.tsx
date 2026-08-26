import { notFound } from "next/navigation";
import { Clock } from "@/components/icons";
import { EmptyState } from "@/components/empty-state";
import { getMyBusinessBySlug } from "@/lib/owner-queries";
import { qrPath } from "@/lib/qr";
import { CartelQR } from "./cartel-qr";

// El cartel es papel: una vez impreso y pegado en el mostrador, no hay deploy
// que lo corrija. Por eso el QR apunta al dominio de verdad y no a
// NEXT_PUBLIC_SITE_URL, que en un deploy de preview sería la URL del preview
// y dejaría al comercio con cien carteles apuntando a una nada.
const DOMINIO_PUBLICO = "https://piki.ar";

export default async function PromocionesPage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  // getMyBusinessBySlug ya deja pasar al admin de Piki: el que tiene la
  // impresora para los carteles es él, no los comercios.
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const url = `${DOMINIO_PUBLICO}/comercio/${business.slug}`;
  const { d, modulos } = qrPath(url);


  return (
    <div className="px-4 md:px-8 py-6 max-w-2xl mx-auto">
      <div className="mb-6">
        <h1 className="text-headline-lg font-bold mb-1">Promociones</h1>
        <p className="text-body-sm text-on-surface-variant">
          Herramientas para que te pidan más.
        </p>
      </div>

      {business.status === "active" ? (
        <CartelQR nombre={business.name} url={url} qrD={d} qrModulos={modulos} />
      ) : (
        // Sin esto, un comercio en revisión podía imprimir un cartel que lleva
        // a una página que todavía no existe.
        //
        // El reloj va tenido de primary: esto no es "no hay nada", es "todavía
        // no" — el cartel aparece solo cuando se active. El círculo queda en el
        // gris de la pieza, que es el que usan todos los vacíos de la app.
        <EmptyState
          icon={<Clock className="size-9 text-primary" />}
          title="Todavía no podés imprimir el cartel"
          description="Tu comercio tiene que estar activo en Piki para que el código lleve a algún lado. Apenas se active, el cartel aparece acá."
        />
      )}
    </div>
  );
}
