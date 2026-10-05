import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// La escala tipográfica de Piki (text-headline-lg, text-body-md, text-label-md…)
// vive a mano en @layer components de globals.css, así que tailwind-merge no
// tiene forma de adivinar que son tamaños de fuente. Sin decírselo las mete en
// el grupo "text-color", y entonces `text-body-md` PISA a `text-on-primary`:
// las dos empiezan con `text-`, tailwind-merge cree que compiten por el color
// y se queda con la última.
//
// El daño era invisible en el código y muy visible en pantalla. El botón
// primario quedaba `bg-primary … text-body-md` sin color: como el preflight de
// Tailwind pone `color: inherit` en los <button>, la letra caía al #1C1C1F del
// body. Blanco sobre el naranja de marca da 5,20:1; ese gris casi negro da
// 3,27:1, y sobre el rojo de "Eliminar" 3,08:1 — los dos por debajo del 4,5:1
// que este mismo archivo declara como piso, y que fue justo el motivo por el
// que en su momento se oscureció el naranja.
//
// Se arregla acá y no en el botón a propósito: cualquier cn() de la app que
// junte un paso tipográfico con un color tenía el mismo agujero.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "headline-xl",
            "headline-lg",
            "headline-md",
            "body-lg",
            "body-md",
            "body-sm",
            "label-lg",
            "label-md",
            "label-sm",
          ],
        },
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatARS(value: number): string {
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency: "ARS",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

// Cargo de servicio del 5%, a cargo del cliente y va íntegro a Piki.
// orders.total NO lo incluye (es solo subtotal + envío − descuento) —
// cualquier pantalla que muestre "Total" de un pedido pago con MP tiene que
// sumarlo acá para reflejar lo que realmente se cobró.
//
// OJO: este número tiene que coincidir con el que usa create_order en la base
// para los pedidos en efectivo (round(v_subtotal * 0.05)). Si se cambia uno
// solo, el checkout muestra un total y el servidor cobra otro. Los dos se
// bajaron juntos el 22/08/2026 (migración 132).
//
// Historia del precio: arrancó en 8% para cubrir el ~7.61% (comisión + IVA)
// que Mercado Pago cobra por procesar el pago, después subió a 10% y ahora
// baja a 5%. OJO: ese costo de MP NO lo paga Piki. En el split, el collector
// es el comercio y MP le descuenta la comisión a él; a Piki le entra el
// marketplace_fee completo, sin deducciones (verificado sobre pagos reales de
// comercios con MP propio). Así que este cargo nunca compensó un costo: es
// margen, y bajarlo es resignar margen a cambio de un total más barato para
// el cliente. Al volumen de agosto de 2026 (32 pedidos entregados en 30 días,
// $462.991 de subtotal) la diferencia es de unos $23.000 por mes.
export const MP_SERVICE_FEE_RATE = 0.05;

export function mpServiceFee(subtotal: number): number {
  return Math.round(subtotal * MP_SERVICE_FEE_RATE);
}

// Lo que realmente se le cobró al cliente por un pedido. Usar SIEMPRE esto para
// mostrar un "Total", en vez de leer order.total.
//
// El cargo de servicio entra distinto según el método de pago:
//   · Mercado Pago → total = subtotal + envío − descuento. El cargo queda AFUERA
//     y hay que sumarlo para llegar a lo que se le cobró.
//   · Efectivo      → el cargo ya está ADENTRO del total, y además queda
//     registrado aparte en cash_service_fee.
// Verificado sobre los pedidos entregados de producción: los 9 de Mercado Pago
// cierran sin el cargo, los 3 de efectivo cierran con el cargo.
//
// Antes esta regla vivía sólo en el comentario de arriba, que le pedía a cada
// pantalla que la aplicara a mano. El detalle del pedido la aplicaba; la lista
// de pedidos del cliente no. Resultado: el mismo pedido mostraba un total en la
// lista y otro adentro, con una diferencia de casi mil pesos.
export function orderTotalCharged(order: {
  total: number | string;
  subtotal: number | string;
  payment_method: string | null;
}): number {
  const total = Number(order.total);
  if (order.payment_method !== "mercadopago") return total;
  return total + mpServiceFee(Number(order.subtotal));
}

// Lo que el comercio le queda debiendo a Piki por un pedido en EFECTIVO.
//
// Tiene que dar exactamente lo mismo que la vista `business_balances` de la
// base, porque ese es el saldo que después cobra `business_recoverable_debt()`
// cuando al comercio le entra un pedido por Mercado Pago. Si los dos números no
// coinciden, el panel le anuncia un descuento y el sistema le cobra otro.
//
//   deuda = total − lo que se llevó el repartidor − business_payout
//
// Lo del repartidor sale del mismo efectivo que juntó: en delivery externo es
// external_delivery_cost, y con un rider de la plataforma es el envío que cobra.
//
// NO es (comisión + cargo de servicio). Esa cuenta solo cierra cuando el
// repartidor se cobra el envío del efectivo; con delivery externo se pasa de
// largo por el costo del rider. Pedido #90: el panel decía $5.400 cuando la
// base iba a cobrar $2.100.
// Cuánto gana Piki con un pedido, desglosado.
//
// Hasta acá el panel mostraba la comisión como si fuera la ganancia, y no lo
// es: el cargo de servicio suele ser MÁS plata que la comisión, y el envío
// puede dar negativo cuando el repartidor cobra más de lo que se le cobró al
// cliente. En el pedido #105 la comisión era $1.360 y la ganancia real
// $2.010 — menos de la mitad de lo que estaba pasando.
//
// La identidad de fondo es simple:
//
//   neto = lo que pagó el cliente − lo que se queda el comercio − el repartidor
//
// y equivale a comisión + cargo de servicio + envío − descuento − repartidor,
// que es como se muestra porque es lo que se puede leer de un vistazo.
//
// El descuento resta SÓLO si el cupón lo puso Piki, que es cuando al comercio
// se le paga completo y el hueco lo tapa la plataforma. Si el cupón lo puso el
// comercio (discount_by_business), Piki no pone un peso: el descuento ya salió
// del pago al comercio y restarlo acá lo contaría dos veces, dibujando pedidos
// en pérdida que en realidad dieron ganancia. Y ésta es la pantalla que se
// mira para decidir si el negocio cierra.
//
// Ojo con los pedidos en efectivo viejos: external_delivery_cost se cargaba
// con "lo que el repartidor sacó del efectivo" y no con lo que costó, así que
// en esos el costo del repartidor queda corto. Desde el flujo nuevo (el
// repartidor deja total − su envío) el campo ya es el costo real.
export type OrderMargin = {
  charged: number;
  commission: number;
  /** Recargo en los precios de los comercios con comisión 0%. Es de Piki. */
  markup: number;
  serviceFee: number;
  deliveryFee: number;
  discount: number;
  riderCost: number;
  net: number;
};

export function orderMargin(order: {
  total: number | string;
  subtotal: number | string;
  payment_method: string | null;
  delivery_fee: number | string | null;
  discount: number | string | null;
  cash_service_fee: number | string | null;
  commission_amount: number | string | null;
  business_payout: number | string | null;
  external_delivery: boolean | null;
  external_delivery_cost: number | string | null;
  rider_payout_delivery_fee: number | string | null;
  // Opcional a propósito: los pedidos anteriores a los cupones del comercio no
  // la traen, y ausente significa lo que valía entonces — lo puso Piki.
  discount_by_business?: boolean | null;
  // Opcional: ausente o 0 en todo comercio con comisión.
  markup_amount?: number | string | null;
}): OrderMargin {
  const charged = orderTotalCharged(order);
  const commission = Number(order.commission_amount ?? 0);
  const markup = Number(order.markup_amount ?? 0);
  const serviceFee =
    order.payment_method === "cash"
      ? Number(order.cash_service_fee ?? 0)
      : mpServiceFee(Number(order.subtotal));
  const deliveryFee = Number(order.delivery_fee ?? 0);
  const discount = Number(order.discount ?? 0);
  // El que sale del bolsillo de Piki. Con cupón del comercio es 0.
  const discountDePiki = order.discount_by_business ? 0 : discount;
  const riderCost = order.external_delivery
    ? Number(order.external_delivery_cost ?? 0)
    : Number(order.rider_payout_delivery_fee ?? 0);
  return {
    charged,
    commission,
    markup,
    serviceFee,
    deliveryFee,
    // Se sigue informando el descuento completo: es lo que el cliente vio
    // restado. Lo que cambia es de qué bolsillo salió, y eso está en `net`.
    discount,
    riderCost,
    net:
      commission + markup + serviceFee + deliveryFee - discountDePiki - riderCost,
  };
}

// Desde cuándo el externo que consigue Piki deja el total completo en el
// local. Antes de esta fecha se operaba al revés —se descontaba lo suyo al
// retirar— y esos pedidos quedan con la cuenta vieja para no moverle la deuda
// a comercios que ya cerraron. Tiene que dar exactamente lo mismo que el corte
// de la vista business_balances (migración 115).
const EXTERNO_PIKI_DEJA_EL_TOTAL_DESDE = Date.parse("2026-08-10T00:00:00-03:00");

function externoDePikiDejaElTotal(order: {
  external_delivery_by?: string | null;
  created_at?: string | null;
}): boolean {
  if (order.external_delivery_by !== "piki") return false;
  if (!order.created_at) return true; // pedido nuevo sin fecha a mano: regla nueva
  return Date.parse(order.created_at) >= EXTERNO_PIKI_DEJA_EL_TOTAL_DESDE;
}

// Cuánto efectivo le deja el repartidor externo al comercio cuando retira el
// pedido, en los pedidos en efectivo que despacha con un externo.
//
// Hay dos casos y dependen de quién consiguió al repartidor:
//
//   · Externo del COMERCIO: se autofinancia. Deja el total menos lo suyo, y
//     después le cobra el total al cliente, así nadie le transfiere nada
//     después.
//
//   · Externo de PIKI: deja el TOTAL completo. Su precio se sabe recién cuando
//     el viaje termina, así que al retirar no hay número con el que
//     descontarse. Piki le paga por afuera y se lo cobra al comercio.
//
// Ojo que lo que cobra el repartidor NO es el envío que paga el cliente: son
// dos números distintos y de ahí venía la confusión. Por eso sale de
// external_delivery_cost, que es lo que se le paga a ese repartidor.
//
// Lo que queda por encima del business_payout es de Piki y se lo cobra al
// comercio (ver businessCashDebt): la deuda queda del lado del comercio, que es
// a quien el sistema le descuenta solo en su próximo pedido por Mercado Pago.
export function externalRiderDropoff(order: {
  total: number | string;
  external_delivery_cost: number | string | null;
  external_delivery_by?: string | null;
  created_at?: string | null;
}): number {
  if (externoDePikiDejaElTotal(order)) return Number(order.total);
  return Math.max(
    0,
    Number(order.total) - Number(order.external_delivery_cost ?? 0),
  );
}

export function businessCashDebt(order: {
  total: number | string;
  business_payout: number | string | null;
  delivery_fee: number | string | null;
  rider_payout_delivery_fee: number | string | null;
  external_delivery: boolean | null;
  external_delivery_cost: number | string | null;
  external_delivery_by?: string | null;
  created_at?: string | null;
}): number {
  // El externo de Piki no se descuenta nada en la puerta, así que el comercio
  // recibe el total y lo debe entero. Lo que Piki le paga a ese repartidor sale
  // de la ganancia de Piki (ver orderMargin), no de esta deuda.
  const riderCut = externoDePikiDejaElTotal(order)
    ? 0
    : order.external_delivery
      ? Number(order.external_delivery_cost ?? 0)
      : Number(order.rider_payout_delivery_fee ?? order.delivery_fee ?? 0);
  return Number(order.total) - riderCut - Number(order.business_payout ?? 0);
}

// Piki solo opera en Argentina (UTC-3, sin horario de verano) — hay que fijar
// esta timeZone explícitamente porque los Server Components renderizan en el
// runtime de Vercel (UTC), no en la del navegador del usuario. Sin esto, toda
// hora mostrada server-side aparece corrida 3 horas.
const AR_TZ = "America/Argentina/Buenos_Aires";

export function formatDateTimeAR(
  date: string | number | Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Date(date).toLocaleString("es-AR", { timeZone: AR_TZ, ...options });
}

export function formatDateAR(
  date: string | number | Date,
  options?: Intl.DateTimeFormatOptions,
): string {
  return new Date(date).toLocaleDateString("es-AR", { timeZone: AR_TZ, ...options });
}

export function formatTimeAR(
  date: string | number | Date,
  options: Intl.DateTimeFormatOptions,
): string {
  return new Date(date).toLocaleTimeString("es-AR", { timeZone: AR_TZ, ...options });
}

/**
 * Haversine distance in km between two lat/lng points,
 * multiplied by a road-correction factor (1.3) since Oberá streets are not straight.
 */
export function distanceKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371; // km
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
}

/**
 * Tarifa de envío por tramos: la base cubre hasta baseRadiusKm, después cada
 * escalón de stepKm cuesta perKm × stepKm, y pasado farThresholdKm ese escalón
 * pasa a costar perKmFar × stepKm. El escalón es por tramo EMPEZADO, no
 * proporcional — con stepKm = 0,1, a 1,55 km ya se pagan los 100 m completos.
 *
 * Los dos tramos se escalonan por separado a propósito: el que vive lejos paga
 * la tarifa cara solo por los km que están de más, no por todo el viaje.
 *
 * Espejo de calc_delivery_fee en la base, que es la que realmente cotiza los
 * pedidos (create_order y quote_delivery la llaman). Si se cambia una, cambiar
 * la otra.
 */
export function calculateDeliveryFee(params: {
  distanceKm: number;
  baseFee: number;
  perKm: number;
  baseRadiusKm: number;
  stepKm?: number;
  farThresholdKm?: number;
  perKmFar?: number;
  /** Piso: ningún envío sale menos que esto. 0 (el default) = sin piso. */
  minFee?: number;
}): number {
  const { distanceKm, baseFee, perKm, baseRadiusKm } = params;
  const stepKm = params.stepKm ?? 1;
  const perKmFar = params.perKmFar ?? perKm;
  const minFee = params.minFee ?? 0;
  // Sin tramo lejano configurado el umbral queda fuera de cualquier viaje real
  // y toda la distancia se cobra a la tarifa normal, como antes.
  const farThresholdKm = Math.max(
    params.farThresholdKm ?? Infinity,
    baseRadiusKm,
  );

  if (distanceKm <= baseRadiusKm) return Math.max(minFee, baseFee);

  // Se redondea el excedente antes de escalonar, igual que en la base: la
  // distancia sale de un cálculo geográfico y sin esto un 1,5000001 km cobraba
  // un escalón entero de más justo en el borde del radio incluido.
  const round3 = (n: number) => Math.round(n * 1000) / 1000;
  const nearKm = round3(Math.min(distanceKm, farThresholdKm) - baseRadiusKm);
  const farKm = round3(Math.max(distanceKm - farThresholdKm, 0));

  let extra = 0;
  if (nearKm > 0) extra += Math.ceil(nearKm / stepKm) * (perKm * stepKm);
  if (farKm > 0) extra += Math.ceil(farKm / stepKm) * (perKmFar * stepKm);

  // El piso se aplica DESPUÉS del redondeo a 50, igual que en la base: si el
  // piso no fuera múltiplo de 50, redondear encima lo movería y dejaría de ser
  // el piso configurado.
  return Math.max(minFee, Math.ceil((baseFee + extra) / 50) * 50);
}
