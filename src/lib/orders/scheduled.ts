/**
 * Cuánto antes de su horario un pedido programado entra al pool de riders.
 *
 * Antes eran 2 horas y el problema era el opuesto al que parece: no que el
 * rider lo tomara tarde, sino demasiado temprano. Un pedido para las 21:00
 * aparecía a las 19:00, un rider lo agarraba, iba al local y se encontraba con
 * que todavía no habían empezado a cocinar. Media hora deja al rider llegando
 * mientras se termina de preparar, que es cuando sirve que esté ahí.
 *
 * OJO: este número tiene que coincidir con el `INTERVAL` que usa
 * `rider_claim_order` en la base (migración 147). Si se cambia uno solo, la
 * lista del rider le muestra un pedido que el servidor después le rechaza.
 *
 * El número vivía escrito a mano en tres lugares —la lista del rider, el
 * barrido de pedidos trabados y la función de la base—; en TypeScript ahora
 * sale de acá.
 */
export const VENTANA_PROGRAMADO_MIN = 30;

export const VENTANA_PROGRAMADO_MS = VENTANA_PROGRAMADO_MIN * 60 * 1000;

/**
 * El instante hasta el cual un programado ya se puede tomar. Un pedido es
 * reclamable si no es programado, o si su `scheduled_for` es anterior a esto.
 */
export function limiteReclamable(desde: Date = new Date()): Date {
  return new Date(desde.getTime() + VENTANA_PROGRAMADO_MS);
}
