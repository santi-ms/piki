import Link from "next/link";
import { redirect } from "next/navigation";
import { Store } from "@/components/icons";
import { getMyBusinesses } from "@/lib/owner-queries";

export default async function AdminIndexPage() {
  const businesses = await getMyBusinesses();
  if (businesses.length === 1) redirect(`/admin/${businesses[0].slug}`);

  if (businesses.length === 0) {
    return (
      <div className="px-6 py-12 max-w-lg mx-auto">
        <div className="text-center mb-6">
          <div className="size-20 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-4">
            <Store className="size-9 text-primary" />
          </div>
          <h1 className="text-headline-lg font-bold mb-2">
            Sumá tu comercio a Piki
          </h1>
          <p className="text-body-md text-on-surface-variant">
            5 minutos. Te revisamos en 24-48hs y te avisamos por email cuando
            esté activo.
          </p>
        </div>

        <ul className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-3 mb-6">
          <li className="flex items-start gap-3 text-body-sm">
            <span className="shrink-0 mt-0.5 size-6 rounded-full bg-primary text-on-primary text-label-md font-black flex items-center justify-center">
              %
            </span>
            <span>
              <strong>8% bonificado los primeros 3 meses</strong> desde la activación.
              Sin alta, sin permanencia.
            </span>
          </li>
          <li className="flex items-start gap-3 text-body-sm">
            <span className="shrink-0 mt-0.5 size-6 rounded-full bg-primary text-on-primary text-label-md font-black flex items-center justify-center">
              $
            </span>
            <span>
              Cobrás <strong>directo en tu cuenta de Mercado Pago</strong>,
              con la comisión ya descontada. Conectás tu cuenta en un clic
              desde el panel.
            </span>
          </li>
          <li className="flex items-start gap-3 text-body-sm">
            <span className="shrink-0 mt-0.5 size-6 rounded-full bg-primary text-on-primary text-label-md font-black flex items-center justify-center">
              ✓
            </span>
            <span>
              Vas a necesitar <strong>CUIT/CUIL</strong>, foto del{" "}
              <strong>DNI</strong> del responsable y la{" "}
              <strong>ubicación</strong> del local.
            </span>
          </li>
        </ul>

        <Link
          href="/admin/nuevo"
          className="block w-full text-center bg-primary text-on-primary px-6 py-3 rounded-full font-bold"
        >
          Empezar
        </Link>
        <p className="text-label-md text-on-surface-variant text-center mt-3">
          ¿Tenés dudas?{" "}
          <Link href="/sumate-comercio" className="text-primary font-semibold">
            Ver toda la info
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="px-6 py-12 max-w-3xl mx-auto">
      <h1 className="text-headline-lg font-bold mb-6">Tus comercios</h1>
      <ul className="space-y-3">
        {businesses.map((b) => (
          <li key={b.id}>
            <Link
              href={`/admin/${b.slug}`}
              className="block bg-surface-container-lowest rounded-2xl p-5 shadow-card hover:-translate-y-0.5 transition-transform"
            >
              <p className="text-body-md font-semibold">{b.name}</p>
              <p className={`text-body-sm font-medium ${statusColor(b.status, b.is_open_now)}`}>
                {statusLabel(b.status, b.is_open_now)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function statusLabel(status: string, isOpen: boolean): string {
  if (status === "pending_approval") return "En revisión";
  if (status === "rejected") return "Rechazado";
  if (status === "suspended") return "Suspendido";
  if (status === "active") return isOpen ? "Abierto" : "Cerrado";
  return status;
}

function statusColor(status: string, isOpen: boolean): string {
  if (status === "pending_approval") return "text-on-surface-variant";
  if (status === "rejected" || status === "suspended") return "text-error";
  if (status === "active" && isOpen) return "text-success";
  return "text-on-surface-variant";
}
