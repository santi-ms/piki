"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { sendChatMessageAction } from "@/lib/chat/actions";
import { Loader2, Send } from "@/components/icons";
import { formatTimeAR } from "@/lib/utils";

type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
};

// Two-way chat. Two modes:
//  - mode='order' (default): conversation is tied to a single order. Used by
//    customer (on /pedidos/[id]) and comercio owner (on /admin/[slug]/...).
//    The conversation row is created lazily on mount via get_or_create_order_chat.
//  - mode='support': customer<->admin thread (chat_conversations.order_id IS
//    NULL). Resolved via get_or_create_support_chat when the caller doesn't
//    pass conversationId, or used directly when admin opens an existing thread.
export function OrderChat({
  orderId,
  conversationId: providedConversationId,
  meId,
  counterpartName,
  mode = "order",
}: {
  orderId?: string;
  conversationId?: string;
  meId: string;
  counterpartName: string;
  mode?: "order" | "support";
}) {
  const [conversationId, setConversationId] = useState<string | null>(
    providedConversationId ?? null,
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [pending, startTransition] = useTransition();
  const [loadError, setLoadError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Bootstrap: resolve the conversation id, load history.
  useEffect(() => {
    let cancelled = false;
    const supabase = createClient();
    (async () => {
      let convId = providedConversationId ?? null;
      if (!convId) {
        if (mode === "order") {
          if (!orderId) {
            setLoadError("Falta orderId.");
            return;
          }
          const { data, error } = await supabase.rpc(
            "get_or_create_order_chat",
            { p_order_id: orderId },
          );
          if (cancelled) return;
          if (error || !data) {
            setLoadError(error?.message ?? "No pudimos abrir el chat.");
            return;
          }
          convId = data as string;
        } else {
          const { data, error } = await supabase.rpc(
            "get_or_create_support_chat",
          );
          if (cancelled) return;
          if (error || !data) {
            setLoadError(error?.message ?? "No pudimos abrir el chat.");
            return;
          }
          convId = data as string;
        }
      }
      if (cancelled || !convId) return;
      setConversationId(convId);
      const { data: msgs, error: msgErr } = await supabase
        .from("chat_messages")
        .select("id, conversation_id, sender_id, content, is_read, created_at")
        .eq("conversation_id", convId)
        .order("created_at", { ascending: true });
      if (cancelled) return;
      if (msgErr) {
        setLoadError(msgErr.message);
        return;
      }
      setMessages((msgs as Message[]) ?? []);
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId, providedConversationId, mode]);

  // Realtime: subscribe to new messages in this conversation. Reconnects on
  // drop (backgrounded tab, network blip) instead of dying silently — see
  // OrdersWatcher for the same pattern. On reconnect/refocus we also
  // re-fetch history, since a plain resubscribe wouldn't backfill whatever
  // arrived while the channel was down.
  useEffect(() => {
    if (!conversationId) return;
    const supabase = createClient();
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    const refetch = async () => {
      const { data: msgs, error } = await supabase
        .from("chat_messages")
        .select("id, conversation_id, sender_id, content, is_read, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: true });
      if (cancelled || error || !msgs) return;
      setMessages((curr) => {
        const byId = new Map<string, Message>(curr.map((m) => [m.id, m]));
        for (const m of msgs as Message[]) byId.set(m.id, m);
        return [...byId.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
      });
    };

    const connect = () => {
      if (cancelled) return;
      channel = supabase
        .channel(`chat:${conversationId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "chat_messages",
            filter: `conversation_id=eq.${conversationId}`,
          },
          (payload) => {
            const msg = payload.new as Message;
            setMessages((curr) =>
              curr.some((m) => m.id === msg.id) ? curr : [...curr, msg],
            );
          },
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (channel) supabase.removeChannel(channel);
            retryTimer = setTimeout(() => {
              connect();
              refetch();
            }, 3000);
          }
        });
    };
    connect();

    const onVisible = () => {
      if (document.visibilityState === "visible") refetch();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [conversationId]);

  // Auto-scroll to bottom on new message.
  useEffect(() => {
    if (!listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages.length]);

  const send = () => {
    const text = input.trim();
    if (!text || !conversationId) return;
    startTransition(async () => {
      const r = await sendChatMessageAction(conversationId, text);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setInput("");
    });
  };

  if (loadError) {
    return (
      <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h2 className="text-headline-md font-semibold mb-2">Chat</h2>
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {loadError}
        </p>
      </section>
    );
  }

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-headline-md font-semibold">Chat con {counterpartName}</h2>
        {!conversationId && (
          <Loader2 className="size-4 animate-spin text-on-surface-variant" />
        )}
      </div>

      <div
        ref={listRef}
        className="bg-surface-container-low rounded-xl p-3 max-h-72 overflow-y-auto space-y-2 mb-3"
        style={{ minHeight: 120 }}
      >
        {messages.length === 0 ? (
          <p className="text-body-sm text-on-surface-variant text-center py-6">
            Todavía no hay mensajes. Mandá el primero.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === meId;
            return (
              <div
                key={m.id}
                className={`flex ${mine ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-body-sm whitespace-pre-wrap break-words ${
                    mine
                      ? "bg-primary text-on-primary rounded-br-sm"
                      : "bg-surface-container-high text-on-surface rounded-bl-sm"
                  }`}
                >
                  {m.content}
                  <span
                    className={`block text-label-md mt-1 ${
                      mine ? "text-on-primary/70" : "text-on-surface-variant"
                    }`}
                  >
                    {formatTimeAR(m.created_at, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="flex gap-2 items-end">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Escribí un mensaje…"
          disabled={!conversationId || pending}
          className="flex-1 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={send}
          disabled={!input.trim() || pending || !conversationId}
          className="size-10 rounded-full bg-primary text-on-primary flex items-center justify-center disabled:opacity-50 shrink-0"
          aria-label="Enviar"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Send className="size-4" />
          )}
        </button>
      </div>
    </section>
  );
}
