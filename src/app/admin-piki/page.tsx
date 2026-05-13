import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ApprovalRow } from "./approval-row";
import { EmptyState } from "@/components/empty-state";
import { Store, Bike } from "@/components/icons";

export default async function AdminPikiHome() {
  const supabase = await createClient();
  const [bizPending, ridersPending, bizActive, ridersActive] = await Promise.all([
    supabase
      .from("businesses")
      .select(
        "id, name, slug, phone, street, number, neighborhood, created_at, owner:profiles!businesses_owner_id_fkey(full_name)",
      )
      .eq("status", "pending_approval")
      .order("created_at", { ascending: true }),
    supabase
      .from("riders")
      .select(
        "id, dni, vehicle_type, vehicle_plate, created_at, profile:profiles!riders_user_id_fkey(full_name, phone)",
      )
      .eq("status", "pending_approval")
      .order("created_at", { ascending: true }),
    supabase
      .from("businesses")
      .select("id, name, slug, status")
      .neq("status", "pending_approval")
      .order("name"),
    supabase
      .from("riders")
      .select(
        "id, status, dni, vehicle_type, profile:profiles!riders_user_id_fkey(full_name)",
      )
      .neq("status", "pending_approval")
      .order("created_at", { ascending: false }),
  ]);

  return (
    <div className="space-y-10">
      <nav className="flex flex-wrap gap-2">
        <Link
          href="/admin-piki/metricas"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-primary text-on-primary hover:opacity-90"
        >
          Métricas
        </Link>
        <Link
          href="/admin-piki/pedidos"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Pedidos
        </Link>
        <Link
          href="/admin-piki/cupones"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Cupones
        </Link>
        <Link
          href="/admin-piki/soporte"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Soporte
        </Link>
        <Link
          href="/admin-piki/settings"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Configuración
        </Link>
      </nav>

      <section>
        <header className="flex items-baseline justify-between mb-4">
          <h1 className="text-headline-lg font-bold">
            Comercios pendientes
          </h1>
          <span className="text-label-md text-on-surface-variant">
            {bizPending.data?.length ?? 0} pendientes
          </span>
        </header>
        {(bizPending.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Store className="size-9" />}
            title="No hay comercios esperando"
            description="Cuando alguien se registre como comercio, aparece acá para revisión."
          />
        ) : (
          <ul className="space-y-3">
            {(bizPending.data ?? []).map((b) => {
              const owner = Array.isArray(b.owner) ? b.owner[0] : b.owner;
              return (
                <li
                  key={b.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 shadow-card flex flex-col md:flex-row md:items-center gap-4"
                >
                  <div className="flex-1">
                    <p className="text-body-md font-semibold">{b.name}</p>
                    <p className="text-body-sm text-on-surface-variant">
                      {owner?.full_name ?? "?"} · {b.phone}
                    </p>
                    <p className="text-label-md text-on-surface-variant">
                      {b.street} {b.number ?? ""}
                      {b.neighborhood ? ` · ${b.neighborhood}` : ""}
                    </p>
                  </div>
                  <ApprovalRow
                    kind="business"
                    id={b.id}
                    onApprove="active"
                    onReject="rejected"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <header className="flex items-baseline justify-between mb-4">
          <h1 className="text-headline-lg font-bold">
            Repartidores pendientes
          </h1>
          <span className="text-label-md text-on-surface-variant">
            {ridersPending.data?.length ?? 0} pendientes
          </span>
        </header>
        {(ridersPending.data ?? []).length === 0 ? (
          <EmptyState
            icon={<Bike className="size-9" />}
            title="No hay repartidores esperando"
            description="Cuando alguien complete el onboarding de rider, aparece acá para aprobar."
          />
        ) : (
          <ul className="space-y-3">
            {(ridersPending.data ?? []).map((r) => {
              const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
              return (
                <li
                  key={r.id}
                  className="bg-surface-container-lowest rounded-2xl p-5 shadow-card flex flex-col md:flex-row md:items-center gap-4"
                >
                  <div className="flex-1">
                    <p className="text-body-md font-semibold">
                      {profile?.full_name ?? "?"}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      DNI {r.dni} · {r.vehicle_type}
                      {r.vehicle_plate ? ` · ${r.vehicle_plate}` : ""}
                    </p>
                    {profile?.phone && (
                      <p className="text-label-md text-on-surface-variant">
                        Tel: {profile.phone}
                      </p>
                    )}
                  </div>
                  <ApprovalRow
                    kind="rider"
                    id={r.id}
                    onApprove="active"
                    onReject="rejected"
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section>
        <h2 className="text-headline-md font-bold mb-3">
          Comercios activos ({bizActive.data?.length ?? 0})
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(bizActive.data ?? []).map((b) => (
            <li
              key={b.id}
              className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-xl px-4 py-3 shadow-card"
            >
              <span className="text-body-md">{b.name}</span>
              <span className="text-label-md text-on-surface-variant">
                {b.status}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="text-headline-md font-bold mb-3">
          Repartidores activos ({ridersActive.data?.length ?? 0})
        </h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
          {(ridersActive.data ?? []).map((r) => {
            const profile = Array.isArray(r.profile) ? r.profile[0] : r.profile;
            return (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-xl px-4 py-3 shadow-card"
              >
                <span className="text-body-md">
                  {profile?.full_name ?? "?"}
                </span>
                <span className="text-label-md text-on-surface-variant">
                  {r.vehicle_type} · {r.status}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
