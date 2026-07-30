import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminClient } from "@/lib/supabase/admin";
import { signDocumentUrl } from "@/lib/storage/sign";
import { BonusForm } from "./bonus-form";
import { DniUpload } from "./dni-upload";
import { ApprovalRow } from "../../approval-row";
import { DeleteBusinessButton } from "./delete-business-button";
import { formatDateAR, formatDateTimeAR } from "@/lib/utils";

export default async function AdminPikiBusinessDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = getAdminClient();

  const { data: b, error } = await supabase
    .from("businesses")
    .select(
      `id, name, slug, status, phone, street, number, neighborhood, city,
       description, cuit, dni_responsable_url,
       commission_rate, commission_rate_bonus, commission_rate_bonus_until, created_at,
       mp_user_id,
       owner:profiles!businesses_owner_id_fkey(id, full_name)`,
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !b) notFound();

  const owner = Array.isArray(b.owner) ? b.owner[0] : b.owner;

  // Email del dueño via RPC admin
  const { data: ownerEmail } = owner?.id
    ? await supabase.rpc("admin_get_user_email", { p_user_id: owner.id })
    : { data: null };

  // Signed URL del DNI (bucket privado)
  const signedDni = await signDocumentUrl(b.dni_responsable_url ?? null);

  const bonusUntil = b.commission_rate_bonus_until
    ? new Date(b.commission_rate_bonus_until)
    : null;
  const bonusActive = bonusUntil ? bonusUntil > new Date() : false;
  const standardRate = Number(b.commission_rate ?? 10);
  const bonusRate = Number(b.commission_rate_bonus ?? 10);
  const isPending = b.status === "pending_approval";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <Link
          href="/admin-piki"
          className="text-label-md text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
        <div className="flex items-center gap-3">
          <DeleteBusinessButton businessId={b.id} businessName={b.name} />
          <StatusBadge status={b.status ?? ""} />
        </div>
      </div>

      {/* Header */}
      <header>
        <h1 className="text-headline-lg font-bold">{b.name}</h1>
        <p className="text-label-md text-on-surface-variant font-mono">{b.slug}</p>
      </header>

      {/* Aprobar / Rechazar si está pendiente */}
      {isPending && (
        <div className="bg-tertiary-container/30 border border-tertiary/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <p className="text-body-sm font-semibold">Este comercio está esperando aprobación.</p>
          <ApprovalRow
            kind="business"
            id={b.id}
            name={b.name}
            onApprove="active"
            onReject="rejected"
          />
        </div>
      )}

      {/* Datos del local */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
        <h2 className="text-headline-md font-semibold">Datos del local</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <DataRow label="Responsable" value={owner?.full_name ?? "—"} />
          <DataRow label="Email" value={(ownerEmail as string | null) ?? "—"} />
          <DataRow label="Teléfono" value={b.phone ?? "—"} />
          <DataRow label="CUIT / CUIL" value={b.cuit ?? "—"} />
          <DataRow
            label="Dirección"
            value={`${b.street ?? ""}${b.number ? ` ${b.number}` : ""}${b.neighborhood ? `, ${b.neighborhood}` : ""}${b.city ? `, ${b.city}` : ""}`}
          />
          <DataRow
            label="Registrado"
            value={
              b.created_at
                ? formatDateTimeAR(b.created_at, {
                    dateStyle: "short",
                    timeStyle: "short",
                  })
                : "—"
            }
          />
          <DataRow
            label="Mercado Pago"
            value={b.mp_user_id ? `Conectado (ID: ${b.mp_user_id})` : "No conectado"}
            highlight={!!b.mp_user_id}
          />
        </div>
        {b.description && (
          <div>
            <p className="text-label-md text-on-surface-variant uppercase tracking-wide mb-1">Descripción</p>
            <p className="text-body-sm">{b.description}</p>
          </div>
        )}
      </section>

      {/* DNI */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
        <h2 className="text-headline-md font-semibold">DNI del responsable</h2>
        {signedDni ? (
          // El DNI se abre al tocarlo, no se incrusta. Al ser una URL firmada
          // el optimizador de Next no la puede tocar (rechaza el query string
          // con 400), así que incrustarla bajaba el archivo original —de hasta
          // 5 MB— en CADA visita a esta ficha, incluso cuando el admin venía a
          // mirar la comisión y no el documento.
          <a href={signedDni} target="_blank" rel="noopener noreferrer" className="block group max-w-sm">
            <div className="aspect-video w-full rounded-xl bg-surface-container flex flex-col items-center justify-center gap-1 text-body-sm text-on-surface-variant group-hover:bg-surface-container-high transition-colors">
              <span className="text-2xl" aria-hidden>
                🪪
              </span>
              <span>Ver el DNI ↗</span>
            </div>
          </a>
        ) : (
          <p className="text-body-sm text-on-surface-variant">
            {b.dni_responsable_url === "pendiente-subir-dni"
              ? "El DNI fue registrado manualmente — subí la imagen acá abajo."
              : "Sin imagen cargada."}
          </p>
        )}
        <DniUpload businessId={b.id} currentUrl={b.dni_responsable_url ?? null} />
      </section>

      {/* Comisión */}
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
        <h2 className="text-headline-md font-semibold">Comisión</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Stat label="Tarifa estándar" value={`${standardRate}%`} />
          <Stat
            label="Tarifa actual"
            value={
              bonusActive
                ? bonusRate < standardRate
                  ? `${bonusRate}% (bonificada)`
                  : `${bonusRate}% (congelada)`
                : `${standardRate}%`
            }
            highlight={bonusActive}
          />
        </div>
        <p className="text-body-sm text-on-surface-variant">
          {bonusActive && bonusUntil
            ? `La bonificación del ${bonusRate}% vence el ${formatDateAR(bonusUntil, {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}. ${
                bonusRate !== standardRate
                  ? `Después pasa a ${standardRate}%.`
                  : `La estándar también es ${standardRate}%, así que no cambia.`
              }`
            : bonusUntil
              ? `Bonificación finalizada el ${formatDateAR(bonusUntil, {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                })}.`
              : "Sin bonificación activa."}
        </p>
        <hr className="border-outline-variant/40" />
        <div>
          <h3 className="text-body-md font-bold mb-2">Extender / modificar bonificación</h3>
          <BonusForm businessId={b.id} currentUntil={b.commission_rate_bonus_until ?? null} />
        </div>
      </section>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    pending_approval: { label: "Pendiente", cls: "bg-tertiary-container/40 text-tertiary" },
    active: { label: "Activo", cls: "bg-success-container text-on-success-container" },
    suspended: { label: "Suspendido", cls: "bg-error-container text-on-error-container" },
    rejected: { label: "Rechazado", cls: "bg-error-container text-on-error-container" },
  };
  const { label, cls } = map[status] ?? { label: status, cls: "bg-surface-container text-on-surface-variant" };
  return (
    <span className={`px-3 py-1 rounded-full text-label-md font-semibold ${cls}`}>
      {label}
    </span>
  );
}

function DataRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-container border border-outline-variant/40 px-4 py-3">
      <p className="text-label-md text-on-surface-variant uppercase tracking-wide">{label}</p>
      <p className={`text-body-sm font-semibold mt-0.5 ${highlight ? "text-primary" : ""}`}>{value}</p>
    </div>
  );
}

function Stat({ label, value, highlight = false }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className={`rounded-xl p-4 border ${highlight ? "bg-tertiary-container/30 border-tertiary/40" : "bg-surface-container border-outline-variant/40"}`}>
      <p className="text-label-md text-on-surface-variant uppercase tracking-wide">{label}</p>
      <p className="text-headline-md font-bold mt-1">{value}</p>
    </div>
  );
}
