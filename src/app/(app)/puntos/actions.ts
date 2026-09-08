"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { errorLegible } from "@/lib/errores-legibles";

/**
 * Canjear puntos por un premio.
 *
 * Toda la lógica —saldo, stock, comercio activo, cerrojo contra el doble
 * toque— vive en canjear_premio (SECURITY DEFINER). Acá no se valida nada de
 * eso a propósito: la RPC se puede llamar derecho por PostgREST sin pasar por
 * esta server action, así que una validación de este lado sería una que no
 * corre siempre.
 */
export async function canjearPremioAction(rewardId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("canjear_premio", {
    p_reward_id: rewardId,
  });
  if (error) return { error: errorLegible(error, "puntos:canje") };

  const r = data as {
    ok?: boolean;
    error?: string;
    code?: string;
    nombre?: string;
    saldo_restante?: number;
  } | null;
  if (!r?.ok) return { error: r?.error ?? "No pudimos canjear el premio." };

  revalidatePath("/puntos");
  // El premio sale como cupón, y los cupones se ven en Perfil y se aplican en
  // el carrito. Sin revalidar esas dos, el premio recién canjeado no aparece
  // donde la persona lo va a buscar.
  revalidatePath("/perfil");
  revalidatePath("/carrito");
  return {
    ok: true as const,
    code: r.code ?? "",
    nombre: r.nombre ?? "",
    saldoRestante: Number(r.saldo_restante ?? 0),
  };
}
