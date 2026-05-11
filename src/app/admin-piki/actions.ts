"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

type BizStatus = Database["public"]["Enums"]["business_status"];
type RiderStatus = Database["public"]["Enums"]["rider_status"];

export async function setBusinessStatusAction(id: string, status: BizStatus) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_business_status", {
    p_id: id,
    p_status: status,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  return { ok: true } as const;
}

export async function setRiderStatusAction(id: string, status: RiderStatus) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_set_rider_status", {
    p_id: id,
    p_status: status,
  });
  if (error) return { error: error.message };
  revalidatePath("/admin-piki");
  return { ok: true } as const;
}
