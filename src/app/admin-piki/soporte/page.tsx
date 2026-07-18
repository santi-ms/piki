import Link from "next/link";
import { getAdminClient } from "@/lib/supabase/admin";
import { EmptyState } from "@/components/empty-state";
import { LifeBuoy, ChevronRight } from "@/components/icons";
import { formatDateTimeAR } from "@/lib/utils";

export const metadata = { title: "Soporte · Admin Piki" };

type Conv = {
  id: string;
  user_id: string;
  last_message_at: string | null;
  created_at: string;
  user: { full_name: string | null } | { full_name: string | null }[] | null;
};

type LastMsg = {
  conversation_id: string;
  content: string;
  sender_id: string;
  is_read: boolean;
  created_at: string;
};

export default async function AdminSupportListPage() {
  const supabase = getAdminClient();

  // All support conversations (order_id is null). The RLS allows admin to
  // read all rows, so this is unscoped by user.
  const { data: convs, error } = await supabase
    .from("chat_conversations")
    .select(
      "id, user_id, last_message_at, created_at, user:profiles!chat_conversations_user_id_fkey(full_name)",
    )
    .is("order_id", null)
    .order("last_message_at", { ascending: false, nullsFirst: false });

  // Resolve "last message" + unread-from-customer flag per conv. One query
  // for the last 200 messages of these convs is plenty for an admin inbox.
  const lastByConv: Record<string, LastMsg> = {};
  const unreadByConv: Record<string, number> = {};
  if (convs && convs.length > 0) {
    const ids = convs.map((c) => c.id);
    const { data: msgs } = await supabase
      .from("chat_messages")
      .select("conversation_id, content, sender_id, is_read, created_at")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false })
      .limit(500);
    for (const m of (msgs as LastMsg[]) ?? []) {
      if (!lastByConv[m.conversation_id]) lastByConv[m.conversation_id] = m;
    }
    // Count unread messages from the *customer* (sender = conv.user_id).
    const userByConv = new Map(convs.map((c) => [c.id, c.user_id]));
    for (const m of (msgs as LastMsg[]) ?? []) {
      const ownerId = userByConv.get(m.conversation_id);
      if (ownerId && m.sender_id === ownerId && !m.is_read) {
        unreadByConv[m.conversation_id] =
          (unreadByConv[m.conversation_id] ?? 0) + 1;
      }
    }
  }

  return (
    <div className="space-y-6">
      <nav className="flex flex-wrap gap-2">
        <Link
          href="/admin-piki"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Inicio
        </Link>
        <Link
          href="/admin-piki/metricas"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Métricas
        </Link>
        <Link
          href="/admin-piki/pedidos"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Pedidos
        </Link>
        <Link
          href="/admin-piki/cupones"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Cupones
        </Link>
        <Link
          href="/admin-piki/soporte"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-primary text-on-primary hover:opacity-90"
        >
          Soporte
        </Link>
        <Link
          href="/admin-piki/settings"
          className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface hover:bg-surface-container-high"
        >
          Configuración
        </Link>
      </nav>

      <header className="flex items-baseline justify-between">
        <h1 className="text-headline-lg font-bold">Soporte</h1>
        <span className="text-label-md text-on-surface-variant">
          {convs?.length ?? 0} conversaciones
        </span>
      </header>

      {error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {error.message}
        </p>
      ) : (convs ?? []).length === 0 ? (
        <EmptyState
          icon={<LifeBuoy className="size-9" />}
          title="No hay conversaciones de soporte"
          description="Cuando un usuario abra un chat desde su perfil, aparece acá."
        />
      ) : (
        <ul className="space-y-2">
          {(convs as Conv[]).map((c) => {
            const userObj = Array.isArray(c.user) ? c.user[0] : c.user;
            const last = lastByConv[c.id];
            const unread = unreadByConv[c.id] ?? 0;
            const when = last?.created_at ?? c.last_message_at ?? c.created_at;
            return (
              <li key={c.id}>
                <Link
                  href={`/admin-piki/soporte/${c.id}`}
                  className="flex items-center gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card hover:bg-surface-container-low"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-body-md font-semibold truncate">
                        {userObj?.full_name ?? "Usuario sin nombre"}
                      </p>
                      {unread > 0 && (
                        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-primary text-on-primary text-label-md font-bold">
                          {unread}
                        </span>
                      )}
                    </div>
                    <p className="text-body-sm text-on-surface-variant truncate">
                      {last
                        ? last.content
                        : "Conversación sin mensajes todavía."}
                    </p>
                  </div>
                  <div className="flex flex-col items-end shrink-0">
                    <span className="text-label-md text-on-surface-variant">
                      {when
                        ? formatDateTimeAR(when, {
                            day: "2-digit",
                            month: "2-digit",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                    </span>
                    <ChevronRight className="size-4 text-on-surface-variant" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
