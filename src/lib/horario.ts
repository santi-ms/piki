// Qué le espera al horario del comercio: hasta cuándo está abierto, o desde
// cuándo vuelve a abrir. Responde la pregunta real del que mira el catálogo a
// las 23:00 — "¿llego a pedir?" — que el par abierto/cerrado solo no contesta.
//
// Refleja la misma convención que is_within_business_hours en Postgres, que es
// quien calcula is_open_now: day_of_week con 0 = domingo (dow de Postgres),
// hora argentina, y una franja con closes_at <= opens_at cierra pasada la
// medianoche del día siguiente.

export type FranjaHoraria = {
  day_of_week: number;
  opens_at: string; // "HH:MM:SS"
  closes_at: string;
  is_closed: boolean | null;
};

export type ProximoHorario =
  | { tipo: "cierra"; hora: string }
  | { tipo: "abre"; hora: string }
  | { tipo: "abre-manana"; hora: string };

const TZ = "America/Argentina/Buenos_Aires";
const DOW: Record<string, number> = {
  Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6,
};

// Día de semana y minutos del día en hora argentina, sin importar dónde esté
// el reloj que ejecuta esto (el server de Vercel corre en UTC).
function ahoraEnArgentina(): { dow: number; minutos: number } {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const valor = (t: string) => partes.find((p) => p.type === t)?.value ?? "";
  // hour12:false puede devolver "24" para la medianoche — se normaliza a 0.
  const hora = Number(valor("hour")) % 24;
  return {
    dow: DOW[valor("weekday")] ?? 0,
    minutos: hora * 60 + Number(valor("minute")),
  };
}

const aMinutos = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const aHora = (t: string) => t.slice(0, 5); // "19:00:00" → "19:00"

/**
 * El próximo evento del horario, o null si no se puede afirmar nada.
 *
 * `abierto` es is_open_now, que manda: si el comercio se cerró a mano estando
 * en horario, no se promete una hora de reapertura que el horario no respalda.
 */
export function proximoHorario(
  franjas: FranjaHoraria[] | null | undefined,
  abierto: boolean,
): ProximoHorario | null {
  if (!franjas?.length) return null;
  const { dow, minutos } = ahoraEnArgentina();
  const dowAyer = (dow + 6) % 7;
  const dowManana = (dow + 1) % 7;

  const activas = franjas.filter((f) => !f.is_closed);
  const deHoy = activas.filter((f) => f.day_of_week === dow);

  if (abierto) {
    // Franja de hoy en curso — normal, o nocturna que sigue hasta mañana.
    const actual = deHoy.find((f) => {
      const abre = aMinutos(f.opens_at);
      const cierra = aMinutos(f.closes_at);
      return cierra > abre
        ? minutos >= abre && minutos < cierra
        : minutos >= abre;
    });
    if (actual) return { tipo: "cierra", hora: aHora(actual.closes_at) };
    // Franja nocturna de ayer que todavía no cerró.
    const deAyer = activas.find(
      (f) =>
        f.day_of_week === dowAyer &&
        aMinutos(f.closes_at) <= aMinutos(f.opens_at) &&
        minutos < aMinutos(f.closes_at),
    );
    if (deAyer) return { tipo: "cierra", hora: aHora(deAyer.closes_at) };
    // Abierto a mano fuera del horario cargado: no hay hora que prometer.
    return null;
  }

  // Cerrado dentro de una franja donde debería estar abierto = lo cerraron a
  // mano (temporarily_closed). Prometer una hora sería inventarla.
  const enHorario = deHoy.some((f) => {
    const abre = aMinutos(f.opens_at);
    const cierra = aMinutos(f.closes_at);
    return cierra > abre ? minutos >= abre && minutos < cierra : minutos >= abre;
  });
  if (enHorario) return null;

  const proximaHoy = deHoy
    .filter((f) => aMinutos(f.opens_at) > minutos)
    .sort((a, b) => aMinutos(a.opens_at) - aMinutos(b.opens_at))[0];
  if (proximaHoy) return { tipo: "abre", hora: aHora(proximaHoy.opens_at) };

  const deManana = activas
    .filter((f) => f.day_of_week === dowManana)
    .sort((a, b) => aMinutos(a.opens_at) - aMinutos(b.opens_at))[0];
  if (deManana) return { tipo: "abre-manana", hora: aHora(deManana.opens_at) };

  // Más lejos que mañana: "abre el jueves" ya es ruido para una tarjeta.
  return null;
}
