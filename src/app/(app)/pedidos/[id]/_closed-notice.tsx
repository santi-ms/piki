import Link from "next/link";
import { Ban, LifeBuoy, Store } from "@/components/icons";

// Motivos automáticos que escribe el sistema (pg_cron, timeouts de pago).
// Al cliente no le sirve leer la jerga interna, así que los traducimos.
const SYSTEM_REASONS: { match: RegExp; text: string }[] = [
  {
    match: /pago no completado/i,
    text: "El pago no se completó a tiempo, así que liberamos el pedido.",
  },
  {
    match: /autom[áa]ticamente/i,
    text: "El comercio no llegó a confirmarlo dentro del tiempo previsto.",
  },
];

function humanizeReason(reason: string): string {
  const hit = SYSTEM_REASONS.find((r) => r.match.test(reason));
  return hit ? hit.text : reason;
}

/**
 * Aviso que reemplaza al seguimiento cuando el pedido se cerró sin entregarse.
 * Antes estos estados no mostraban absolutamente nada: el cliente veía la
 * pantalla del pedido sin titular, sin motivo y sin saber qué pasaba con su
 * plata. Acá decimos las tres cosas.
 */
export function OrderClosedNotice({
  status,
  reason,
  paymentMethod,
  paymentStatus,
  businessName,
  businessSlug,
}: {
  status: string;
  reason: string | null;
  paymentMethod: string | null;
  paymentStatus: string | null;
  businessName: string | null;
  businessSlug: string | null;
}) {
  const rejected = status === "rejected_by_business";
  const cancelled = status === "cancelled";
  if (!rejected && !cancelled) return null;

  const cleanReason = reason?.trim() ? humanizeReason(reason.trim()) : null;

  const wasPaid =
    paymentMethod === "mercadopago" &&
    (paymentStatus === "paid" || paymentStatus === "refunded");

  return (
    <section className="bg-error-container/25 border border-error/30 rounded-2xl p-5 mb-4 animate-slide-up">
      <div className="flex items-start gap-3">
        <div className="size-11 rounded-full bg-error/15 text-error flex items-center justify-center shrink-0">
          <Ban className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="text-headline-md font-bold leading-tight text-on-surface">
            {rejected
              ? businessName
                ? `${businessName} no pudo tomar tu pedido`
                : "El comercio no pudo tomar tu pedido"
              : "Tu pedido fue cancelado"}
          </h1>

          <div className="mt-3 bg-surface-container-lowest rounded-xl p-3">
            <p className="text-label-md text-on-surface-variant">Motivo</p>
            <p className="text-body-md text-on-surface mt-0.5">
              {cleanReason ??
                (rejected
                  ? "El comercio no dejó un motivo. Suele pasar cuando se quedaron sin stock o estaban al límite de la cocina."
                  : "No quedó registrado un motivo para esta cancelación.")}
            </p>
          </div>

          <p className="text-body-sm text-on-surface-variant mt-3">
            {wasPaid
              ? paymentStatus === "refunded"
                ? "Ya te devolvimos el dinero a tu cuenta de Mercado Pago. Según tu banco, puede tardar hasta 5 días hábiles en impactar."
                : "Estamos devolviéndote el dinero por Mercado Pago. Puede tardar hasta 5 días hábiles en impactar en tu cuenta."
              : "No te cobramos nada por este pedido."}
          </p>

          <div className="flex flex-wrap gap-2 mt-4">
            {businessSlug ? (
              <Link
                href={`/comercio/${businessSlug}`}
                className="bg-primary text-on-primary font-bold px-4 py-2.5 rounded-full text-body-sm flex items-center gap-2"
              >
                <Store className="size-4" />
                Volver al comercio
              </Link>
            ) : null}
            <Link
              href="/perfil/soporte"
              className="bg-surface-container text-on-surface font-semibold px-4 py-2.5 rounded-full text-body-sm flex items-center gap-2"
            >
              <LifeBuoy className="size-4" />
              Necesito ayuda
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
