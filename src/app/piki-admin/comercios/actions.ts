"use server";

import { revalidatePath } from "next/cache";
import { getAdminClient } from "@/lib/supabase/admin";
import { getCurrentUser } from "@/lib/supabase/auth";
import { sendEmail } from "@/lib/email/send";
import { businessApprovedEmail, businessRejectedEmail } from "@/lib/email/templates";

const PIKI_ADMIN_EMAIL = process.env.PIKI_ADMIN_EMAIL ?? "santinomartins539@gmail.com";

async function assertPikiAdmin() {
  const user = await getCurrentUser();
  if (!user || user.email !== PIKI_ADMIN_EMAIL) {
    throw new Error("No autorizado");
  }
}

export async function approveBusinessAction(businessId: string) {
  await assertPikiAdmin();
  const admin = getAdminClient();

  const { error } = await admin.rpc("admin_set_business_status", {
    p_business_id: businessId,
    p_status: "active",
  });
  if (error) return { error: error.message };

  // Buscar datos del comercio y dueño para el email
  const { data: biz } = await admin
    .from("businesses")
    .select("name, slug, owner_id")
    .eq("id", businessId)
    .maybeSingle();

  if (biz?.owner_id) {
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name, email:id")
      .eq("id", biz.owner_id)
      .maybeSingle();

    // Obtener email del usuario desde auth
    const { data: authUser } = await admin.auth.admin.getUserById(biz.owner_id);
    const email = authUser?.user?.email;
    const name = profile?.full_name ?? email ?? "Comercio";

    if (email && biz.name && biz.slug) {
      const tpl = businessApprovedEmail(name, biz.name, biz.slug);
      void sendEmail({ to: email, ...tpl });
    }
  }

  revalidatePath("/piki-admin/comercios");
  return { ok: true };
}

export async function rejectBusinessAction(businessId: string) {
  await assertPikiAdmin();
  const admin = getAdminClient();

  const { error } = await admin.rpc("admin_set_business_status", {
    p_business_id: businessId,
    p_status: "rejected",
  });
  if (error) return { error: error.message };

  const { data: biz } = await admin
    .from("businesses")
    .select("name, owner_id")
    .eq("id", businessId)
    .maybeSingle();

  if (biz?.owner_id) {
    const { data: authUser } = await admin.auth.admin.getUserById(biz.owner_id);
    const email = authUser?.user?.email;
    const { data: profile } = await admin
      .from("profiles")
      .select("full_name")
      .eq("id", biz.owner_id)
      .maybeSingle();
    const name = profile?.full_name ?? email ?? "Comercio";

    if (email && biz.name) {
      const tpl = businessRejectedEmail(name, biz.name);
      void sendEmail({ to: email, ...tpl });
    }
  }

  revalidatePath("/piki-admin/comercios");
  return { ok: true };
}
