import { Wallet } from "@/components/icons";
import { formatARS, mpServiceFee } from "@/lib/utils";

/**
 * Qué pasa con la plata, en la pantalla que el cliente tiene abierta cuando
 * tocan el timbre.
 *
 * El checkout ya lo explica ("pagás todo ahora, envío incluido"), y durante
 * un tiempo eso alcanzó como justificación para no repetirlo acá. Pero el
 * cliente leyó esa frase una vez, cuarenta minutos antes de que llegue el
 * repartidor. En el momento en que se pregunta "¿le tengo que dar algo?",
 * esta pantalla le mostraba "Pago: Mercado Pago" y un total en grande, sin
 * decir en ningún lado que ya estaba pago.
 *
 * Sólo mientras el pedido está vivo: una vez entregado el desglose de abajo
 * alcanza, y si se canceló manda OrderClosedNotice, que habla del reembolso.
 */
export function PaymentNotice({
  status,
  paymentMethod,
  paymentStatus,
  subtotal,
  total,
  cashChangeFor,
}: {
  status: string;
  paymentMethod: string | null;
  paymentStatus: string | null;
  subtotal: number;
  total: number;
  cashChangeFor: number | null;
}) {
  const closed =
    status === "delivered" ||
    status === "cancelled" ||
    status === "rejected_by_business";
  if (closed) return null;

  if (paymentMethod === "cash") {
    // El total en efectivo ya trae adentro el cargo de servicio, así que este
    // número es exactamente el que le va a pedir el repartidor en la puerta —
    // el mismo que ve él en su pantalla.
    return (
      <Card
        tone="cash"
        title={`Tené ${formatARS(total)} listos`}
        body={
          <>
            Le pagás al repartidor cuando te entregue, envío incluido.
            {cashChangeFor ? (
              <> Avisaste que pagás con {formatARS(cashChangeFor)}.</>
            ) : null}
          </>
        }
      />
    );
  }

  // Mercado Pago sin acreditar todavía: de eso ya hablan NewOrderBanner y
  // MpPaymentBanner arriba, no hace falta una tercera voz.
  if (paymentMethod !== "mercadopago" || paymentStatus !== "paid") return null;

  return (
    <Card
      tone="paid"
      title="Este pedido ya está pago"
      body={
        <>
          Pagaste {formatARS(total + mpServiceFee(subtotal))} online, envío
          incluido. <strong>No le des plata a nadie en la puerta.</strong>
        </>
      }
    />
  );
}

function Card({
  tone,
  title,
  body,
}: {
  tone: "paid" | "cash";
  title: string;
  body: React.ReactNode;
}) {
  const paid = tone === "paid";
  return (
    <section
      className={`rounded-2xl p-4 mb-4 flex items-start gap-3 animate-slide-up ${
        paid
          ? "bg-success/12 border border-success/30"
          : "bg-tertiary-container/30 border border-tertiary/30"
      }`}
    >
      <div
        className={`size-10 rounded-full flex items-center justify-center shrink-0 ${
          paid ? "bg-success-container text-on-success-container" : "bg-tertiary/20 text-tertiary"
        }`}
      >
        <Wallet className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-body-md font-bold text-on-surface">{title}</p>
        <p className="text-body-sm text-on-surface-variant mt-0.5">{body}</p>
      </div>
    </section>
  );
}
