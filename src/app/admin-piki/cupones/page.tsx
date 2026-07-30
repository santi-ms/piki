import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { formatARS, formatDateAR } from "@/lib/utils";

const TYPE_LABEL: Record<string, string> = {
  percentage: "Porcentaje",
  fixed_amount: "Monto fijo",
  free_delivery: "Envío gratis",
};

function formatValue(type: string, value: number): string {
  if (type === "percentage") return `${value}%`;
  if (type === "fixed_amount") return formatARS(value);
  return "—";
}

export default async function CuponesPage() {
  const supabase = getAdminClient();
  const { data: coupons } = await supabase
    .from("coupons")
    .select(
      "id, code, description, type, value, max_uses, uses_count, is_active, valid_until",
    )
    .order("created_at", { ascending: false });

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-headline-lg font-bold">Cupones</h1>
          <p className="text-body-sm text-on-surface-variant">
            Promociones de descuento aplicables en el checkout.
          </p>
        </div>
        <Link
          href="/admin-piki/cupones/nuevo"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-primary text-on-primary hover:opacity-90"
        >
          Nuevo cupón
        </Link>
      </header>

      {(coupons ?? []).length === 0 ? (
        <p className="text-body-md text-on-surface-variant bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
          Todavía no hay cupones cargados.
        </p>
      ) : (
        <ul className="space-y-2">
          {(coupons ?? []).map((c) => (
            <li key={c.id}>
              <Link
                href={`/admin-piki/cupones/${c.id}`}
                className="block bg-surface-container-lowest rounded-2xl p-4 shadow-card hover:bg-surface-container-low transition"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-body-md font-bold tracking-wider">
                      {c.code}
                    </p>
                    <p className="text-body-sm text-on-surface-variant truncate">
                      {c.description ?? "Sin descripción"}
                    </p>
                  </div>
                  <span
                    className={`text-label-md px-2 py-0.5 rounded-full font-semibold ${
                      c.is_active
                        ? "bg-success-container text-on-success-container"
                        : "bg-surface-container text-on-surface-variant"
                    }`}
                  >
                    {c.is_active ? "Activo" : "Inactivo"}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-label-md text-on-surface-variant">
                  <span>{TYPE_LABEL[c.type] ?? c.type}</span>
                  <span>{formatValue(c.type, Number(c.value))}</span>
                  <span>
                    Usos: {c.uses_count}
                    {c.max_uses ? ` / ${c.max_uses}` : ""}
                  </span>
                  {c.valid_until && (
                    <span>
                      Vence{" "}
                      {formatDateAR(c.valid_until, {
                        dateStyle: "short",
                      })}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
