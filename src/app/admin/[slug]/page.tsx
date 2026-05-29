import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getMyBusinessBySlug,
  getBusinessTodayStats,
  getBusinessOrders,
} from "@/lib/owner-queries";
import { formatARS } from "@/lib/utils";
import { ChevronRight } from "@/components/icons";
import { ToggleOpen } from "../_components/toggle-open";
import { ClosedBanner } from "../_components/closed-banner";
import { PushToggle } from "@/components/push-toggle";
import { OrdersWatcher } from "@/components/realtime/orders-watcher";
import { getAdminClient } from "@/lib/supabase/admin";

export default async function AdminDashboard(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const business = await getMyBusinessBySlug(slug);
  if (!business) notFound();

  const isPending = business.status === "pending_approval";
  const isRejected = business.status === "rejected";
  const isSuspended = business.status === "suspended";

  if (isPending || isRejected || isSuspended) {
    return (
      <div className="px-4 md:px-8 py-10 max-w-xl mx-auto space-y-5">
        <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center">
          <div className="size-16 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-4 text-primary text-2xl">
            {isPending ? "⏳" : isRejected ? "✕" : "⏸"}
          </div>
          <h1 className="text-headline-lg font-bold mb-2">
            {isPending && "Tu comercio está en revisión"}
            {isRejected && "Tu comercio fue rechazado"}
            {isSuspended && "Tu comercio está suspendido"}
          </h1>
          <p className="text-body-md text-on-surface-variant mb-2">
            {isPending &&
              "Estamos revisando tus datos. Te avisamos por email apenas esté activo (24-48hs hábiles)."}
            {isRejected &&
              "Si pensás que es un error, escribinos a soporte para revisarlo."}
            {isSuspended &&
              "Contactanos para resolver el motivo y reactivar tu cuenta."}
          </p>
          <p className="text-body-sm text-on-surface-variant">
            Comercio: <strong>{business.name}</strong>
          </p>
        </div>

        {isPending && (
          <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card space-y-4">
            <div>
              <p className="text-headline-md font-bold mb-1">
                Mientras esperás, dejá todo listo
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Podés ir cargando el catálogo y las fotos. Queda en borrador
                hasta que activemos el comercio.
              </p>
            </div>
            <ul className="space-y-2">
              <NextStepLink
                href={`/admin/${slug}/menu`}
                title="Cargar productos"
                desc="Subí tu menú con fotos y precios."
              />
              <NextStepLink
                href={`/admin/${slug}/configuracion`}
                title="Configurar horarios"
                desc="Días y horas en que recibís pedidos."
              />
              <NextStepLink
                href={`/admin/${slug}/configuracion`}
                title="Cargar imagen de portada"
                desc="La que ven los clientes en el listado."
              />
            </ul>
            <div className="text-label-md text-on-surface-variant pt-2 border-t border-outline-variant/40 space-y-1">
              <p>
                <strong className="text-on-surface">Comisión:</strong> 8%
                bonificado durante los primeros 3 meses desde la activación,
                15% después.
              </p>
              <p>
                <strong className="text-on-surface">Cobros:</strong> los pedidos
                se pagan con Mercado Pago. Una vez activo, conectá tu cuenta de
                MP desde{" "}
                <span className="font-semibold text-on-surface">
                  Configuración → Pagos
                </span>{" "}
                para empezar a recibir pedidos.
              </p>
              <p className="text-primary font-semibold">
                Próximamente: pagos en efectivo.
              </p>
            </div>
          </div>
        )}
      </div>
    );
  }

  const adminClient = getAdminClient();
  const [stats, activeOrders, settingRow] = await Promise.all([
    getBusinessTodayStats(business.id),
    getBusinessOrders(business.id, "active"),
    adminClient
      .from("platform_settings")
      .select("value")
      .eq("key", "pre_launch_mode")
      .maybeSingle(),
  ]);
  const preLaunch = settingRow.data?.value === true;

  return (
    <div className="px-4 md:px-8 py-6 max-w-5xl mx-auto">
      <OrdersWatcher
        channel={`admin-dashboard:${business.id}`}
        filter={`business_id=eq.${business.id}`}
      />
      {business.status === "active" && (!business.is_open_now || preLaunch) ? (
        <ClosedBanner
          slug={business.slug}
          businessId={business.id}
          preLaunch={preLaunch}
        />
      ) : null}

      <div className="mb-6">
        <p className="text-label-md text-on-surface-variant">
          Panel del comercio
        </p>
        <h1 className="text-headline-lg font-bold">{business.name}</h1>
      </div>

      {business.status === "active" && business.is_open_now && !preLaunch ? (
        <div className="mb-6">
          <ToggleOpen
            slug={business.slug}
            businessId={business.id}
            isOpen={business.is_open_now}
          />
        </div>
      ) : null}

      <div className="mb-6">
        <PushToggle label="Avisarme de pedidos nuevos" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        <Stat label="Pedidos hoy" value={String(stats.totalOrders)} />
        <Stat label="Activos" value={String(stats.activeCount)} accent />
        <Stat label="Entregados" value={String(stats.deliveredCount)} />
        <Stat label="Recaudado hoy" value={formatARS(stats.payoutToday)} />
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-headline-md font-semibold">Pedidos activos</h2>
          <Link
            href={`/admin/${slug}/pedidos`}
            className="text-body-sm text-primary font-semibold flex items-center gap-1"
          >
            Ver todos <ChevronRight className="size-4" />
          </Link>
        </div>
        {activeOrders.length === 0 ? (
          <p className="text-body-md text-on-surface-variant bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
            Sin pedidos activos por ahora.
          </p>
        ) : (
          <ul className="space-y-3">
            {activeOrders.slice(0, 5).map((o) => (
              <li key={o.id}>
                <Link
                  href={`/admin/${slug}/pedidos/${o.id}`}
                  className="block bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:-translate-y-0.5 transition-transform"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <p className="text-body-md font-semibold">
                      Pedido #{o.order_number}
                      <span className="text-on-surface-variant font-normal">
                        {" "}
                        · {o.customer?.full_name ?? "Cliente"}
                      </span>
                    </p>
                    <StatusBadge status={o.status as string} />
                  </div>
                  <p className="text-body-sm text-on-surface-variant">
                    {o.items?.length ?? 0} producto(s) ·{" "}
                    {new Date(o.created_at).toLocaleTimeString("es-AR", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                  <p className="text-body-md font-bold text-primary mt-1">
                    {formatARS(Number(o.total))}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function NextStepLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center justify-between gap-3 bg-surface-container-low rounded-xl px-4 py-3 hover:bg-surface-container"
      >
        <div>
          <p className="text-body-md font-semibold">{title}</p>
          <p className="text-label-md text-on-surface-variant">{desc}</p>
        </div>
        <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
      </Link>
    </li>
  );
}

function Stat({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-4 shadow-card ${
        accent ? "bg-primary text-on-primary" : "bg-surface-container-lowest"
      }`}
    >
      <p className={accent ? "text-label-md opacity-90" : "text-label-md text-on-surface-variant"}>
        {label}
      </p>
      <p className="text-headline-lg font-bold">{value}</p>
    </div>
  );
}

const STATUS_BADGE: Record<string, string> = {
  pending_business: "bg-error-container text-on-error-container",
  preparing: "bg-tertiary-container/30 text-on-tertiary-container",
  ready_for_pickup: "bg-tertiary-container/30 text-on-tertiary-container",
  awaiting_rider: "bg-secondary-container/30 text-on-secondary-container",
  picked_up: "bg-tertiary-container/30 text-on-tertiary-container",
  in_transit: "bg-tertiary-container/30 text-on-tertiary-container",
  delivered: "bg-success/15 text-success",
  cancelled: "bg-surface-container-high text-on-surface-variant",
  rejected_by_business: "bg-error-container text-on-error-container",
};

const STATUS_LABEL: Record<string, string> = {
  pending_business: "Pendiente",
  preparing: "Preparando",
  ready_for_pickup: "Listo",
  awaiting_rider: "Buscando rider",
  picked_up: "Retirado",
  in_transit: "En camino",
  delivered: "Entregado",
  cancelled: "Cancelado",
  rejected_by_business: "Rechazado",
};

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`shrink-0 text-label-md font-semibold px-2 py-0.5 rounded-full ${
        STATUS_BADGE[status] ?? "bg-surface-container-high"
      }`}
    >
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}
