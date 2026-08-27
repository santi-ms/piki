import Link from "next/link";
import { redirect } from "next/navigation";
import { getMyBusinesses } from "@/lib/owner-queries";
import { Plus } from "@/components/icons";

export default async function AdminIndexPage() {
  const businesses = await getMyBusinesses();
  if (businesses.length === 0) redirect("/admin/nuevo");
  if (businesses.length === 1) redirect(`/admin/${businesses[0].slug}`);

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
      <Link
        href="/admin/nuevo"
        className="mt-6 inline-flex items-center gap-2 bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm"
      >
        <Plus className="size-4" />
        Agregar sucursal
      </Link>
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
