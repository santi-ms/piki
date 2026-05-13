import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getAdminClient } from "@/lib/supabase/admin";
import { OrderChat } from "@/components/order-chat";

export const metadata = { title: "Conversación · Admin Piki" };

export default async function AdminSupportThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const me = await getCurrentUser();
  if (!me) notFound();

  const supabase = await createClient();
  const { data: conv } = await supabase
    .from("chat_conversations")
    .select(
      "id, user_id, order_id, user:profiles!chat_conversations_user_id_fkey(full_name, phone)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!conv || conv.order_id !== null) notFound();

  const userObj = Array.isArray(conv.user) ? conv.user[0] : conv.user;

  // Get the user email via the service-role client (auth.users isn't in
  // public schema). Best-effort: if it fails we just don't show it.
  let userEmail: string | null = null;
  try {
    const admin = getAdminClient();
    const { data } = await admin.auth.admin.getUserById(conv.user_id);
    userEmail = data.user?.email ?? null;
  } catch {
    /* noop */
  }

  // Best-effort: mark all customer-sent messages in this conversation as
  // read now that the admin is looking at the thread.
  await supabase
    .from("chat_messages")
    .update({ is_read: true })
    .eq("conversation_id", id)
    .eq("sender_id", conv.user_id)
    .eq("is_read", false);

  return (
    <div className="space-y-4">
      <Link
        href="/admin-piki/soporte"
        className="inline-flex items-center text-body-sm text-on-surface-variant"
      >
        <ChevronRight className="size-4 rotate-180" />
        Volver a soporte
      </Link>
      <header className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h1 className="text-headline-md font-bold">
          {userObj?.full_name ?? "Usuario sin nombre"}
        </h1>
        <p className="text-body-sm text-on-surface-variant">
          {userEmail ?? "(email no disponible)"}
          {userObj?.phone ? ` · ${userObj.phone}` : ""}
        </p>
      </header>

      <OrderChat
        mode="support"
        conversationId={conv.id}
        meId={me.id}
        counterpartName={userObj?.full_name ?? "Usuario"}
      />
    </div>
  );
}
