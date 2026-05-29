"use server";

import { revalidatePath } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";

async function assertAdmin() {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") throw new Error("No autorizado");
}

export type RegisterDepositInput = {
  riderId: string;
  amount: number;
  paidAt: string;
  reference?: string;
  notes?: string;
};

export async function registerDepositAction(input: RegisterDepositInput) {
  await assertAdmin();
  if (!input.amount || input.amount <= 0) {
    return { error: "El monto debe ser positivo." };
  }
  const supabase = getAdminClient();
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
