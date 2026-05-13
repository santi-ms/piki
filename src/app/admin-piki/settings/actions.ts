"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUserWithRole } from "@/lib/supabase/auth";

export async function updatePlatformSettingAction(input: {
  key: string;
  value: string;
}) {
  const { user, role } = await getCurrentUserWithRole();
  if (!user || role !== "admin") return { error: "No autorizado." };

  let parsed: unknown;
  try {
    parsed = JSON.parse(input.value);
  } catch {
    return { error: "JSON inválido." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("platform_settings")
    .update({
      value: parsed as never,
      updated_by: user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("key", input.key);

  if (error) return { error: error.message };
  revalidatePath("/admin-piki/settings");
  return { ok: true } as const;
}
