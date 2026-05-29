import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { ApproveButtons } from "./approve-buttons";

const PIKI_ADMIN_EMAIL = process.env.PIKI_ADMIN_EMAIL ?? "santinomartins539@gmail.com";

export default async function PikiAdminComerciosPage() {
  const user = await getCurrentUser();
  if (!user || user.email !== PIKI_ADMIN_EMAIL) {
    redirect("/iniciar-sesion");
  }

  const admin = getAdminClient();

  // Traer todos los comercios ordenados por estado y fecha
  const { data: businesses } = await admin
    .from("businesses")
    .select(
      `id, name, slug, phone, street, number, neighborhood, city,
       status, created_at, cuit, dni_responsable_url,
       owner:profiles!businesses_owner_id_fkey ( full_name ),
       category:categories ( name )`,
    )
    .order("status")
    .order("created_at", { ascending: false });

  const pending = (businesses ?? []).filter((b) => b.status === "pending_approval");
  const active = (businesses ?? []).filter((b) => b.status === "active");
  const others = (businesses ?? []).filter(
    (b) => b.status !== "pending_approval" && b.status !== "active",
  );

  return (
    <div className="min-h-dvh bg-background px-4 py-8 max-w-3xl mx-auto">
      <h1 className="text-2xl font-black mb-1">Panel Piki — Comercios</h1>
      <p className="text-sm text-gray-500 mb-8">
        {pending.length} pendiente(s) · {active.length} activo(s)
      </p>

      {pending.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 text-orange-600">⏳ Pendientes de revisión</h2>
          <ul className="space-y-4">
            {pending.map((b) => (
              <BusinessCard key={b.id} b={b} />
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section className="mb-8">
          <h2 className="text-lg font-bold mb-3 text-gray-500">Rechazados / Suspendidos</h2>
          <ul className="space-y-4">
            {others.map((b) => (
              <BusinessCard key={b.id} b={b} />
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="text-lg font-bold mb-3 text-green-600">✓ Activos ({active.length})</h2>
        <ul className="space-y-2">
          {active.map((b) => (
            <li key={b.id} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm flex justify-between items-center">
              <div>
                <p className="font-semibold">{b.name}</p>
                <p className="text-sm text-gray-500">{b.slug}</p>
              </div>
              <a
                href={`/admin/${b.slug}`}
                className="text-sm text-blue-600 font-semibold"
                target="_blank"
                rel="noopener noreferrer"
              >
                Ver panel →
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function BusinessCard({
  b,
}: {
  b: {
    id: string;
    name: string;
    slug: string;
    phone: string | null;
    street: string | null;
    number: string | null;
    neighborhood: string | null;
    city: string | null;
    status: string;
    created_at: string;
    cuit: string | null;
    dni_responsable_url: string | null;
    owner: { full_name: string | null } | null;
    category: { name: string } | null;
  };
}) {
  const address = [b.street, b.number, b.neighborhood, b.city]
    .filter(Boolean)
    .join(" ");

  return (
    <li className="bg-white rounded-2xl p-5 border border-gray-200 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-bold text-lg">{b.name}</p>
          <p className="text-sm text-gray-500">
            {b.category?.name ?? "—"} · {new Date(b.created_at).toLocaleDateString("es-AR")}
          </p>
        </div>
        <span
          className={`shrink-0 text-xs font-bold px-2 py-1 rounded-full ${
            b.status === "pending_approval"
              ? "bg-orange-100 text-orange-700"
              : b.status === "active"
                ? "bg-green-100 text-green-700"
                : "bg-gray-100 text-gray-600"
          }`}
        >
          {b.status}
        </span>
      </div>

      <div className="text-sm space-y-1 text-gray-700">
        <p><strong>Responsable:</strong> {b.owner?.full_name ?? "—"}</p>
        <p><strong>Teléfono:</strong> {b.phone ?? "—"}</p>
        <p><strong>Dirección:</strong> {address || "—"}</p>
        <p><strong>CUIT:</strong> {b.cuit ?? "—"}</p>
      </div>

      {b.dni_responsable_url && (
        <a
          href={b.dni_responsable_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-sm text-blue-600 font-semibold underline"
        >
          Ver foto DNI →
        </a>
      )}

      {b.status === "pending_approval" && (
        <ApproveButtons businessId={b.id} businessName={b.name} />
      )}
    </li>
  );
}
