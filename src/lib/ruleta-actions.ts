"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type Premio = {
  peso: number;
  label: string;
  tipo: "percentage" | "fixed_amount" | "free_delivery";
  valor: number;
  tope: number | null;
  minimo: number | null;
};

export type EstadoRuleta = {
  logueado: boolean;
  dia?: number; // ISO: 1 lunes … 7 domingo
  viernes?: { disponible: boolean; ya_giro_esta_semana: boolean; premios: Premio[] };
  creditos?: { vouchers: number; premios: Premio[] };
};

export type ResultadoGiro =
  | { ok: true; label: string; codigo: string; vence: string; minimo: string | null; indice: number }
  | { error: string };

export async function getEstadoRuleta(): Promise<EstadoRuleta> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("wheel_status" as never);
  if (error || !data) return { logueado: false };
  return data as unknown as EstadoRuleta;
}

// El premio lo decide la base, no el navegador: acá sólo se pasa el pedido y se
// devuelve lo que salió. La animación de la rueda frena donde diga `indice`.
export async function girarRuleta(kind: "viernes" | "creditos"): Promise<ResultadoGiro> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("wheel_spin" as never, {
    p_kind: kind,
  } as never);

  if (error) return { error: error.message };
  revalidatePath("/ruleta");
  return data as unknown as ResultadoGiro;
}
