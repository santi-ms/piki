import type { CuponPropio } from "@/lib/cupones";

/**
 * Cómo se nombra un cupón cuando no trae descripción propia.
 *
 * Vive aparte de `cupones.ts` porque ese archivo es `server-only` (lee la base
 * con la sesión) y esto lo necesita el checkout, que corre en el cliente.
 */
export function etiquetaCupon(c: CuponPropio): string {
  if (c.type === "free_delivery") return "Envío gratis";
  if (c.type === "fixed_amount") {
    return `$${Math.round(c.value).toLocaleString("es-AR")} de descuento`;
  }
  return `${Math.round(c.value)}% de descuento`;
}

/**
 * Hasta cuándo sirve, en los términos en que lo piensa la persona.
 *
 * Los cupones de la rueda de los viernes vencen a la medianoche de ese mismo
 * día, así que "vence 8/8" leído un viernes se entiende como "tengo hasta
 * mañana" cuando en realidad quedan horas. Por eso hoy y mañana se nombran.
 */
export function vencimientoCupon(validUntil: string | null): string {
  if (!validUntil) return "Sin vencimiento";

  const vence = new Date(validUntil);
  if (Number.isNaN(vence.getTime())) return "";

  const enAR = (d: Date) =>
    d.toLocaleDateString("en-CA", {
      timeZone: "America/Argentina/Buenos_Aires",
    });

  const ahora = new Date();
  // El vencimiento cae a las 00:00 del día siguiente, así que el último día
  // útil es el anterior: sin este ajuste un cupón que muere hoy a medianoche
  // se anuncia como si venciera mañana.
  const ultimoDia = new Date(vence.getTime() - 1000);
  const manana = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);

  if (enAR(ultimoDia) === enAR(ahora)) return "Vence hoy a las 12 de la noche";
  if (enAR(ultimoDia) === enAR(manana)) return "Vence mañana";

  return `Vence el ${vence.toLocaleDateString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    day: "numeric",
    month: "long",
  })}`;
}
