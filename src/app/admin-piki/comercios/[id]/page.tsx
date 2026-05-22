import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { BonusForm } from "./bonus-form";

export default async function AdminPikiBusinessDetail(props: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await props.params;
  const supabase = await createClient();
  const { data: b, error } = await supabase
    .from("businesses")
    .select(
      `id, name, slug, status, phone, street, number, neighborhood, city,
       commission_rate, commission_rate_bonus_until, created_at,
       owner:profiles!businesses_owner_id_fkey(full_name)`,
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !b) notFound();

  const owner = Array.isArray(b.owner) ? b.owner[0] : b.owner;
  const bonusUntil = b.commission_rate_bonus_until
    ? new Date(b.commission_rate_bonus_until)
    : null;
  const bonusActive = bonusUntil ? bonusUntil > new Date() : false;
  const standardRate = Number(b.commission_rate ?? 15);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin-piki"
          className="text-label-md text-on-surface-variant hover:text-on-surface"
        >
          ← Volver
        </Link>
      </div>

      <header>
        <h1 className="text-headline-lg font-bold">{b.name}</h1>
        <p className="text-body-sm text-on-surface-variant">
          {owner?.full_name ?? "?"} · {b.phone ?? "sin teléfono"} ·{" "}
          <span className="font-semibold">{b.status}</span>
        </p>
        <p className="text-label-md text-on-surface-variant mt-1">
          {b.street} {b.number ?? ""}
          {b.neighborhood ? ` · ${b.neighborhood}` : ""}
        </p>
      </header>

      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
        <h2 className="text-headline-md font-semibold">Comisión</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Stat label="Tarifa estándar" value={`${standardRate}%`} />
          <Stat
            label="Tarifa actual"
            value={bonusActive ? "8% (bonificada)" : `${standardRate}%`}
            highlight={bonusActive}
          />
        </div>

        <p className="text-body-sm text-on-surface-variant">
          {bonusActive && bonusUntil
            ? `La bonificación del 8% vence el ${bonusUntil.toLocaleDateString(
                "es-AR",
                { day: "2-digit", month: "2-digit", year: "numeric" },
              )}. Después pasa a ${standardRate}%.`
            : bonusUntil
              ? `Bonificación finalizada el ${bonusUntil.toLocaleDateString(
                  "es-AR",
                  { day: "2-digit", month: "2-digit", year: "numeric" },
                )}.`
              : "Sin bonificación activa."}
        </p>

        <hr className="border-outline-variant/40" />

        <div>
          <h3 className="text-body-md font-bold mb-2">
            Extender / modificar bonificación
          </h3>
          <BonusForm
            businessId={b.id}
            currentUntil={b.commission_rate_bonus_until ?? null}
          />
        </div>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={
        "rounded-xl p-4 border " +
        (highlight
          ? "bg-tertiary-container/30 border-tertiary/40"
          : "bg-surface-container border-outline-variant/40")
      }
    >
      <p className="text-label-md text-on-surface-variant uppercase tracking-wide">
        {label}
      </p>
      <p className="text-headline-md font-bold mt-1">{value}</p>
    </div>
  );
}
