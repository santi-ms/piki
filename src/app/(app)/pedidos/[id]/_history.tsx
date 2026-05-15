import { Clock } from "@/components/icons";

type Props = {
  createdAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  riderArrivedAt: string | null;
  status: string;
};

const fmt = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("es-AR", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : null;

// Compact ordered list of every state transition the order has been through.
// Shows only the steps that actually happened (no placeholders for the future),
// so the customer can scroll back and see exactly when things moved.
export function OrderHistory({
  createdAt,
  acceptedAt,
  readyAt,
  pickedUpAt,
  deliveredAt,
  cancelledAt,
  riderArrivedAt,
  status,
}: Props) {
  const events: { label: string; at: string }[] = [];
  if (createdAt) events.push({ label: "Pedido recibido", at: createdAt });
  if (acceptedAt) events.push({ label: "Aceptado por el comercio", at: acceptedAt });
  if (readyAt) events.push({ label: "Listo para retirar", at: readyAt });
  if (riderArrivedAt)
    events.push({ label: "Rider llegó al comercio", at: riderArrivedAt });
  if (pickedUpAt)
    events.push({ label: "Rider salió con el pedido", at: pickedUpAt });
  if (deliveredAt) events.push({ label: "Entregado", at: deliveredAt });
  if (cancelledAt && status === "cancelled")
    events.push({ label: "Pedido cancelado", at: cancelledAt });

  if (events.length <= 1) return null;

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
      <h2 className="text-headline-md font-semibold mb-3 flex items-center gap-2">
        <Clock className="size-5 text-primary" />
        Historial
      </h2>
      <ol className="space-y-2">
        {events.map((e, i) => (
          <li
            key={i}
            className="flex items-start gap-3 text-body-sm border-l-2 border-outline-variant/40 pl-3"
          >
            <div>
              <p className="font-semibold text-on-surface">{e.label}</p>
              <p className="text-on-surface-variant text-label-md">{fmt(e.at)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
