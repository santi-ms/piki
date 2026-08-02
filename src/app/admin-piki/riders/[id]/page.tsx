import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { signDocumentUrls } from "@/lib/storage/sign";
import { formatARS, formatDateTimeAR } from "@/lib/utils";
import { DocPreview, DocMissing } from "../../_components/doc-preview";

// Ficha del repartidor. La documentación sólo se veía mientras estaba
// pendiente de aprobación: apenas lo aprobabas desaparecía del panel y no
// quedaba ninguna pantalla donde mirarla. Los archivos nunca se borraron —
// faltaba dónde verlos. Si alguna vez hay un problema con un repartidor
// (un choque, un reclamo, un paquete que no llegó) esto es el respaldo.
const STATUS_LABEL: Record<string, string> = {
  active: "Activo",
  pending_approval: "Pendiente de aprobación",
  rejected: "Rechazado",
  suspended: "Suspendido",
};

const STATUS_BADGE: Record<string, string> = {
  active: "bg-success-container text-on-success-container",
  pending_approval: "bg-error-container text-on-error-container",
  rejected: "bg-surface-container-high text-on-surface-variant",
  suspended: "bg-error-container text-on-error-container",
};

const AVAILABILITY_LABEL: Record<string, string> = {
  online: "En línea",
  offline: "Desconectado",
  on_delivery: "En viaje",
};

export default async function AdminPikiRiderDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = getAdminClient();

  const { data: rider } = await supabase
    .from("riders")
    .select(
      `id, dni, vehicle_type, vehicle_plate, status, availability,
       last_seen_at, rating_avg, rating_count, total_deliveries, created_at,
       dni_front_url, dni_back_url, license_url, vehicle_photo_url,
       payout_alias, payout_cbu, payout_holder,
       profile:profiles!riders_user_id_fkey(full_name, phone),
       city:cities(name)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (!rider) notFound();

  const profile = Array.isArray(rider.profile) ? rider.profile[0] : rider.profile;
  const city = Array.isArray(rider.city) ? rider.city[0] : rider.city;

  // Las cuatro firmas en paralelo: son llamadas a storage y en serie se notan.
  const [front, back, license, vehicle] = await signDocumentUrls([
    rider.dni_front_url,
    rider.dni_back_url,
    rider.license_url,
    rider.vehicle_photo_url,
  ]);

  // Entregas y ganancias del repartidor. rider_payout_delivery_fee es lo que
  // cobra por viaje, así que la suma es lo que se le pagó (o se le debe).
  const { data: entregas } = await supabase
    .from("orders")
    .select("id, order_number, delivered_at, rider_payout_delivery_fee")
    .eq("rider_id", id)
    .eq("status", "delivered")
    .order("delivered_at", { ascending: false })
    .limit(10);

  const ultimas = entregas ?? [];
  const totalUltimas = ultimas.reduce(
    (acc, o) => acc + Number(o.rider_payout_delivery_fee ?? 0),
    0,
  );

  const docs = [
    { label: "DNI frente", url: front },
    { label: "DNI dorso", url: back },
    { label: "Licencia de conducir", url: license },
    { label: "Foto del vehículo", url: vehicle },
  ];
  const faltantes = docs.filter((d) => !d.url).length;

  return (
    <div className="space-y-6">
      <header className="flex items-baseline justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-headline-lg font-bold">
            {profile?.full_name ?? "Repartidor"}
          </h1>
          <span
            className={`text-label-md font-semibold px-2.5 py-1 rounded-full ${
              STATUS_BADGE[rider.status] ?? "bg-surface-container-high"
            }`}
          >
            {STATUS_LABEL[rider.status] ?? rider.status}
          </span>
        </div>
        <Link
          href="/admin-piki"
          className="text-body-sm text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </header>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">Datos</h2>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-body-sm">
          <Dato label="DNI" value={rider.dni ?? "—"} />
          <Dato
            label="Teléfono"
            value={
              profile?.phone ? (
                <a href={`tel:${profile.phone}`} className="text-primary hover:underline">
                  {profile.phone}
                </a>
              ) : (
                "—"
              )
            }
          />
          <Dato label="Vehículo" value={rider.vehicle_type ?? "—"} />
          <Dato label="Patente" value={rider.vehicle_plate || "—"} />
          <Dato label="Ciudad" value={city?.name ?? "—"} />
          <Dato
            label="Estado ahora"
            value={AVAILABILITY_LABEL[rider.availability] ?? rider.availability}
          />
          <Dato
            label="Última señal"
            value={
              rider.last_seen_at
                ? formatDateTimeAR(rider.last_seen_at, {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : "Nunca"
            }
          />
          <Dato
            label="Se registró"
            value={formatDateTimeAR(rider.created_at, { dateStyle: "short" })}
          />
          <Dato label="Entregas totales" value={String(rider.total_deliveries ?? 0)} />
          <Dato
            label="Calificación"
            value={
              rider.rating_count
                ? `${Number(rider.rating_avg).toFixed(1)} (${rider.rating_count})`
                : "Sin calificaciones"
            }
          />
        </dl>
      </section>

      {/* Dónde transferirle. Lo carga el repartidor desde su app; antes había
          que pedírselo por WhatsApp en cada liquidación. */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">Dónde cobra</h2>
        {rider.payout_alias ? (
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-2 gap-x-6 text-body-sm">
            <Dato label="Alias" value={rider.payout_alias} />
            <Dato label="CBU / CVU" value={rider.payout_cbu || "—"} />
            <Dato
              label="Titular"
              value={rider.payout_holder || profile?.full_name || "—"}
            />
          </dl>
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            Todavía no cargó sus datos. Los carga él desde{" "}
            <span className="font-semibold">Mis ganancias</span> en su app.
          </p>
        )}
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <div className="flex items-baseline justify-between gap-3 flex-wrap mb-3">
          <h2 className="text-headline-md font-semibold">Documentación</h2>
          {faltantes > 0 && (
            <span className="text-label-md font-semibold px-2.5 py-1 rounded-full bg-error-container text-on-error-container">
              Falta{faltantes === 1 ? "" : "n"} {faltantes} de 4
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {docs.map((d) =>
            d.url ? (
              <DocPreview key={d.label} label={d.label} url={d.url} />
            ) : (
              <DocMissing key={d.label} label={d.label} />
            ),
          )}
        </div>
      </section>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-3">
          Últimas entregas
        </h2>
        {ultimas.length === 0 ? (
          <p className="text-body-md text-on-surface-variant">
            Todavía no completó ninguna entrega.
          </p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-body-sm">
                <thead className="text-label-md text-on-surface-variant">
                  <tr className="border-b border-outline-variant/40">
                    <th className="py-2 pr-3 font-semibold">Pedido</th>
                    <th className="py-2 pr-3 font-semibold">Entregado</th>
                    <th className="py-2 font-semibold text-right">Envío</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/40">
                  {ultimas.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2 pr-3">
                        <Link
                          href={`/admin-piki/pedidos/${o.id}`}
                          className="font-semibold hover:underline"
                        >
                          #{o.order_number}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-on-surface-variant whitespace-nowrap">
                        {o.delivered_at
                          ? formatDateTimeAR(o.delivered_at, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : "—"}
                      </td>
                      <td className="py-2 text-right font-semibold">
                        {formatARS(Number(o.rider_payout_delivery_fee ?? 0))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-label-md text-on-surface-variant mt-3">
              {ultimas.length} entrega{ultimas.length === 1 ? "" : "s"} ·{" "}
              {formatARS(totalUltimas)} en envíos
            </p>
          </>
        )}
      </section>
    </div>
  );
}

function Dato({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex justify-between gap-3 border-b border-outline-variant/20 py-1">
      <dt className="text-on-surface-variant">{label}</dt>
      <dd className="font-semibold text-right">{value}</dd>
    </div>
  );
}
