import Link from "next/link";
import { Plus, Store } from "@/components/icons";

type Sucursal = { id: string; slug: string; name: string; status: string };

// Un dueño puede tener varios comercios desde siempre —register_as_business
// cuelga cada uno de auth.uid() y nunca chequeó que fuera el primero— pero no
// había un solo link que llevara a /admin/nuevo estando ya adentro del panel.
// El alta funcionaba y era inalcanzable.
//
// Va en Configuración además del sidebar porque el sidebar es solo desktop: en
// el celular la barra de abajo tiene sus cinco tabs y no entra una sexta, así
// que "Local" es el único lugar desde donde un dueño con el teléfono en la mano
// puede llegar a esto.
export function SucursalesCard({
  sucursales,
  currentSlug,
}: {
  sucursales: Sucursal[];
  currentSlug?: string;
}) {
  const varias = sucursales.length > 1;

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <h2 className="text-headline-md font-semibold mb-1">
        {varias ? "Tus sucursales" : "Sucursales"}
      </h2>
      <p className="text-body-sm text-on-surface-variant mb-4">
        {varias
          ? "Cada sucursal tiene su propia carta, horarios y estado de abierto o cerrado."
          : "Si tenés más de un local, podés sumarlo acá y manejarlo desde esta misma cuenta."}
      </p>

      {varias && (
        <ul className="space-y-2 mb-4">
          {sucursales.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/${s.slug}`}
                aria-current={s.slug === currentSlug ? "page" : undefined}
                className={
                  s.slug === currentSlug
                    ? "flex items-center gap-2 px-3 py-2 rounded-xl bg-primary-container/20 text-primary font-semibold text-body-sm"
                    : "flex items-center gap-2 px-3 py-2 rounded-xl text-on-surface hover:bg-surface-container-high text-body-sm transition-colors"
                }
              >
                <Store className="size-4 shrink-0" />
                <span className="line-clamp-1 flex-1">{s.name}</span>
                <span className="text-label-md text-on-surface-variant shrink-0">
                  {estadoLabel(s.status)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <Link
        href="/admin/nuevo"
        className="inline-flex items-center gap-2 bg-primary text-on-primary font-semibold px-4 py-2 rounded-full text-body-sm"
      >
        <Plus className="size-4" />
        Agregar sucursal
      </Link>

      {/* register_as_business devuelve el comercio existente si el dueño ya
          tiene uno con el mismo nombre, para no duplicar por doble submit.
          El efecto colateral es que dos sucursales homónimas serían la misma
          fila, así que se avisa antes y no después de que no pasó nada. */}
      <p className="text-body-sm text-on-surface-variant mt-3">
        Poneles nombres distintos para diferenciarlas — por ejemplo
        &laquo;Rotonda&raquo; y &laquo;Centro&raquo;.
      </p>
    </div>
  );
}

function estadoLabel(status: string): string {
  if (status === "pending_approval") return "En revisión";
  if (status === "rejected") return "Rechazado";
  if (status === "suspended") return "Suspendido";
  return "";
}
