import "server-only";
import { createClient } from "@/lib/supabase/server";

export type Premio = {
  id: string;
  nombre: string;
  descripcion: string | null;
  puntos: number;
  tipo: "descuento" | "envio_gratis";
  valor: number | null;
  min_order_amount: number | null;
  stock: number | null;
  comercio_nombre: string | null;
  comercio_slug: string | null;
  me_alcanza: boolean;
};

export type Movimiento = {
  delta: number;
  motivo: "pedido" | "canje" | "reverso" | "ajuste";
  detalle: string | null;
  created_at: string;
};

/**
 * El saldo sale de sumar el ledger, no de una columna: ver la migración
 * puntos_se_ganan_al_entregar_el_pedido. Acá simplemente se lee.
 *
 * Devuelve 0 ante cualquier error en vez de romper la pantalla. Un saldo que
 * no cargó se parece bastante a no tener puntos, y la alternativa —una
 * pantalla de error donde debería estar el premio— es peor.
 */
export async function getMiSaldo(): Promise<number> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("mi_saldo_de_puntos");
    if (error) throw error;
    return Number(data ?? 0);
  } catch (err) {
    console.error("[puntos] no se pudo leer el saldo:", err);
    return 0;
  }
}

/**
 * El catálogo se muestra con sesión y sin ella: hay que poder ver para qué
 * sirven los puntos antes de tener uno. `me_alcanza` viene en false para el
 * visitante sin sesión, que es lo correcto.
 */
export async function getCatalogo(): Promise<Premio[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("catalogo_de_premios");
    if (error) throw error;
    return (data ?? []) as Premio[];
  } catch (err) {
    console.error("[puntos] no se pudo leer el catálogo:", err);
    return [];
  }
}

export async function getMisMovimientos(): Promise<Movimiento[]> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("mis_movimientos_de_puntos");
    if (error) throw error;
    return (data ?? []) as Movimiento[];
  } catch (err) {
    console.error("[puntos] no se pudieron leer los movimientos:", err);
    return [];
  }
}

/**
 * El premio más barato que todavía no alcanza. Es lo que convierte un número
 * suelto ("tenés 552 puntos") en algo que se entiende sin saber la escala:
 * cuánto falta y para qué.
 *
 * Si ya le alcanza para todo, no hay nada que faltar y devuelve null.
 */
export function proximoPremio(saldo: number, catalogo: Premio[]): Premio | null {
  return (
    catalogo
      .filter((p) => p.puntos > saldo)
      .sort((a, b) => a.puntos - b.puntos)[0] ?? null
  );
}
