import { formatARS, formatTimeAR, orderTotalCharged } from "@/lib/utils";
import { parseSelectedOptions } from "@/lib/order-options";

const HORA: Intl.DateTimeFormatOptions = { hour: "2-digit", minute: "2-digit" };

export type ComandaOrder = {
  id: string;
  order_number: number;
  status: string;
  payment_method: string | null;
  subtotal: number | string;
  // Lo que suman los ítems a los precios que cargó el comercio. Es lo que se
  // imprime en la línea "Subtotal"; `subtotal` sigue siendo lo que pagó el
  // cliente y es lo que necesita el TOTAL para calcular el cargo de servicio.
  base_subtotal?: number | string | null;
  delivery_fee: number | string | null;
  total: number | string;
  created_at: string;
  is_scheduled?: boolean | null;
  scheduled_for?: string | null;
  cash_change_for?: number | string | null;
  customer_notes?: string | null;
  // Llega tipado como Json desde los tipos generados de Supabase: puede ser
  // cualquier cosa, así que se acepta suelto y se estrecha al leerlo.
  delivery_address_snapshot?: unknown;
  customer?: { full_name?: string | null; phone?: string | null } | null;
  items?: Array<{
    id: string;
    product_name: string;
    quantity: number;
    subtotal: number | string;
    selected_options?: unknown;
  }> | null;
};

// La comanda que sale por la impresora térmica del comercio. Se dibuja en HTML
// y la imprime el navegador: así anda con cualquier impresora que el sistema ya
// tenga instalada —USB, de red, la que sea— sin drivers propios ni un agente
// corriendo en la máquina del comercio.
//
// El ancho de 80mm y el negro puro no son decoración: el papel térmico no tiene
// escala de grises, así que cualquier color del panel sale como una mancha gris
// clara o directamente no sale. Todo lo de acá es negro sobre blanco a
// propósito y no usa los tokens de color de la app.
export function ComandaTicket({
  order,
  businessName,
}: {
  order: ComandaOrder;
  businessName: string;
}) {
  const snap = order.delivery_address_snapshot;
  const a: Record<string, unknown> =
    snap && typeof snap === "object" && !Array.isArray(snap)
      ? (snap as Record<string, unknown>)
      : {};
  const str = (v: unknown) => (v == null ? "" : String(v));

  const direccion = [
    [str(a.street), str(a.number)].filter(Boolean).join(" "),
    a.apartment ? `dto ${str(a.apartment)}` : "",
    str(a.neighborhood),
  ]
    .filter(Boolean)
    .join(" · ");

  const items = order.items ?? [];
  const efectivo = order.payment_method === "cash";
  const cambio = order.cash_change_for ? Number(order.cash_change_for) : 0;

  return (
    <div className="comanda">
      <p className="comanda-titulo">#{order.order_number}</p>
      <p className="comanda-centro">{businessName}</p>
      <p className="comanda-centro">
        {formatTimeAR(order.created_at, HORA)}
        {order.is_scheduled && order.scheduled_for
          ? ` · PROGRAMADO ${formatTimeAR(order.scheduled_for, HORA)}`
          : ""}
      </p>

      <div className="comanda-sep" />

      <ul className="comanda-items">
        {items.map((it) => {
          const opciones = parseSelectedOptions(it.selected_options);
          return (
            <li key={it.id} className="comanda-item">
              <div className="comanda-fila">
                <span className="comanda-cant">{it.quantity}x</span>
                <span className="comanda-nombre">{it.product_name}</span>
                <span className="comanda-precio">
                  {formatARS(Number(it.subtotal))}
                </span>
              </div>
              {opciones.length > 0 && (
                <p className="comanda-opciones">
                  {opciones.map((o) => o.name).join(", ")}
                </p>
              )}
            </li>
          );
        })}
        {items.length === 0 && <li className="comanda-item">(sin ítems)</li>}
      </ul>

      {/* La aclaración del cliente va destacada y antes de los totales: es lo
          que más se pasa por alto leyendo del celular y lo que más reclamos
          genera después. */}
      {order.customer_notes ? (
        <>
          <div className="comanda-sep" />
          <p className="comanda-nota">NOTA: {order.customer_notes}</p>
        </>
      ) : null}

      <div className="comanda-sep" />

      <div className="comanda-fila">
        <span className="comanda-nombre">Subtotal</span>
        <span className="comanda-precio">
          {formatARS(Number(order.base_subtotal ?? order.subtotal))}
        </span>
      </div>
      {order.delivery_fee != null && (
        <div className="comanda-fila">
          <span className="comanda-nombre">Envío</span>
          <span className="comanda-precio">
            {formatARS(Number(order.delivery_fee))}
          </span>
        </div>
      )}
      <div className="comanda-fila comanda-total">
        <span className="comanda-nombre">TOTAL</span>
        <span className="comanda-precio">
          {formatARS(
            orderTotalCharged({
              total: order.total,
              subtotal: order.subtotal,
              payment_method: order.payment_method,
            }),
          )}
        </span>
      </div>
      <p className="comanda-pago">
        {efectivo ? "EFECTIVO" : "PAGADO CON MERCADO PAGO"}
        {efectivo && cambio > 0 ? ` · cambio para ${formatARS(cambio)}` : ""}
      </p>

      <div className="comanda-sep" />

      <p className="comanda-cliente">{order.customer?.full_name ?? "—"}</p>
      {order.customer?.phone && <p>{order.customer.phone}</p>}
      {direccion && <p>{direccion}</p>}
      {a.reference ? <p>Ref: {str(a.reference)}</p> : null}
    </div>
  );
}
