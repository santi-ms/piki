"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type RegisterDepositInput = {
  riderId: string;
  amount: number;
  paidAt: string;
  reference?: string;
  notes?: string;
};

export async function registerDepositAction(input: RegisterDepositInput) {
  if (!input.amount || input.amount <= 0) {
    return { error: "El monto debe ser positivo." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_register_rider_deposit", {
    p_rider_id: input.riderId,
    p_amount: input.amount,
    p_paid_at: input.paidAt,
    p_reference: input.reference,
    p_notes: input.notes,
  });
  if (error) return { error: error.message };
  revalidatePath(`/admin-piki/liquidacion/rider/${input.riderId}`);
  revalidatePath(`/admin-piki/liquidacion`);
  return { ok: true } as const;
}
