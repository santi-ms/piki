import { Clock } from "@/components/icons";
import { formatDateTimeAR } from "@/lib/utils";

type Props = {
  createdAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  riderArrivedAt: string | null;
  status: string;
  // Lo llevó el repartidor del comercio: no hubo ningún rider de Piki, así que
  // el historial no puede nombrar a uno.
  externalDelivery?: boolean;
};

const fmt = (iso: string | null) =>
  iso
    ? formatDateTimeAR(iso, {
        dateStyle: "short",
        timeStyle: "short",
      })
    : null;

export function OrderHistory({
  createdAt,
  acceptedAt,
  readyAt,
  pickedUpAt,
  deliveredAt,
  cancelledAt,
  riderArrivedAt,
  status,
  externalDelivery = false,
}: Props) {
  const events: { label: string; at: string }[] = [];
  if (createdAt) events.push({ label: "Pedido recibido", at: createdAt });
  if (acceptedAt) events.push({ label: "Aceptado por el comercio", at: acceptedAt });
  if (readyAt) events.push({ label: "Listo para retirar", at: readyAt });
  if (riderArrivedAt) events.push({ label: "Rider llegó al comercio", at: riderArrivedAt });
  if (pickedUpAt)
    events.push({
      label: externalDelivery
        ? "El repartidor del comercio salió con el pedido"
        : "Rider salió con el pedido",
      at: pickedUpAt,
    });
  if (deliveredAt) events.push({ label: "¡Pedido entregado!", at: deliveredAt });
  if (cancelledAt && status === "cancelled")
    events.push({ label: "Pedido cancelado", at: cancelledAt });

  if (events.length <= 1) return null;

  const isDelivered = status === "delivered";
  const isCancelled = status === "cancelled";

  return (
    <section
      className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 animate-slide-up"
      style={{ animationDelay: "300ms" }}
    >
      <h2 className="text-body-md font-bold text-on-surface mb-4 flex items-center gap-2">
        <Clock className="size-4 text-primary" />
        Historial
      </h2>

      <ol className="relative">
        {/* Línea vertical conectora */}
        <div className="absolute left-[9px] top-2 bottom-2 w-px bg-outline-variant/50" />

        {events.map((e, i) => {
          const isLast = i === events.length - 1;
          const isFirst = i === 0;
          const dotColor =
            isLast && isCancelled
              ? "bg-error border-error/30"
              : isLast && isDelivered
                ? "bg-success border-success/30"
                : isFirst
                  ? "bg-primary border-primary/30"
                  : "bg-outline border-outline/30";

          return (
            <li
              key={i}
              className="relative flex gap-4 pb-4 last:pb-0 animate-fade-up"
              style={{ animationDelay: `${i * 40 + 320}ms`, opacity: 0 }}
            >
              {/* Dot */}
              <div
                className={`relative z-10 size-[18px] rounded-full border-2 shrink-0 mt-0.5 ${dotColor}`}
              />

              {/* Texto */}
              <div className="min-w-0 flex-1">
                <p className={`text-body-sm font-bold ${isLast && isCancelled ? "text-error" : isLast && isDelivered ? "text-success" : "text-on-surface"}`}>
                  {e.label}
                </p>
                <p className="text-label-md text-on-surface-variant mt-0.5">
                  {fmt(e.at)}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
