/**
 * Traduce un error de Postgres/Supabase a algo que un comercio pueda leer.
 *
 * Hoy las server actions del panel devuelven `error.message` crudo, así que
 * cuando algo falla el dueño de la rotisería lee cosas como:
 *
 *   new row for relation "products" violates check constraint
 *   "products_compare_at_price_mayor"
 *
 * y llama por teléfono. El mensaje técnico sigue existiendo —va a la consola
 * del servidor, que es donde sirve— pero lo que se muestra en pantalla dice qué
 * pasó y qué hacer.
 *
 * Sólo se traduce lo que se sabe traducir. Un error desconocido cae en un
 * mensaje genérico ANTES que mostrar el texto de Postgres: si no lo entendemos
 * nosotros, el comercio menos.
 */

type ErrorSupabase = {
  message?: string;
  code?: string;
  details?: string | null;
  hint?: string | null;
};

const POR_CODIGO: Record<string, string> = {
  // Violación de CHECK: un valor fuera de rango que la base rechaza.
  "23514": "Alguno de los datos que cargaste no es válido. Revisalos y probá de nuevo.",
  // Único duplicado.
  "23505": "Ya existe algo con ese nombre o ese código. Probá con otro.",
  // Clave foránea: se apunta a algo que no existe o se borra algo en uso.
  "23503": "Eso está en uso y no se puede borrar todavía.",
  // NOT NULL.
  "23502": "Te faltó completar un dato obligatorio.",
  // RLS o permisos.
  "42501": "No tenés permiso para hacer eso.",
  // Sin sesión.
  "28000": "Se cerró tu sesión. Volvé a entrar y probá de nuevo.",
  // Timeout de statement.
  "57014": "La operación tardó demasiado. Probá de nuevo en un momento.",
};

// Algunos errores llegan sin código pero con un mensaje reconocible.
const POR_TEXTO: [RegExp, string][] = [
  [/compare_at_price/i, "El precio anterior tiene que ser mayor al precio de ahora."],
  [/duplicate key/i, "Ya existe algo con ese nombre o ese código. Probá con otro."],
  [/violates row-level security/i, "No tenés permiso para hacer eso."],
  [/JWT|token/i, "Se cerró tu sesión. Volvé a entrar y probá de nuevo."],
  [/fetch failed|network|ECONNRESET/i, "No pudimos conectar. Fijate la señal y probá de nuevo."],
];

const GENERICO = "No pudimos guardar el cambio. Probá de nuevo en un momento.";

export function errorLegible(err: ErrorSupabase | null | undefined, contexto?: string): string {
  if (!err) return GENERICO;

  // El técnico va al log del servidor, donde sirve para diagnosticar.
  console.error(`[${contexto ?? "panel"}]`, err.code ?? "", err.message ?? err);

  if (err.code && POR_CODIGO[err.code]) return POR_CODIGO[err.code];

  const texto = `${err.message ?? ""} ${err.details ?? ""}`;
  for (const [patron, mensaje] of POR_TEXTO) {
    if (patron.test(texto)) return mensaje;
  }

  // Un RAISE EXCEPTION propio de nuestras funciones ya viene escrito para que
  // lo lea una persona ("Este comercio no acepta pagos en efectivo."). Se
  // reconoce porque es corto, termina en punto y no menciona nada de Postgres.
  const m = (err.message ?? "").trim();
  if (
    m.length > 0 &&
    m.length <= 160 &&
    !/relation|constraint|column|syntax|null value|violates|function .*does not exist/i.test(m)
  ) {
    return m;
  }

  return GENERICO;
}
