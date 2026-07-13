"use server";

import { createClient } from "@/lib/supabase/server";
import { notifyChatMessage } from "@/lib/push/notifications";
import { rateLimit } from "@/lib/rate-limit";

// Inserts a chat message and fires a push to the recipient. Returns the new
// message id on success so the client UI can confirm.
export async function sendChatMessageAction(
  conversationId: string,
  content: string,
): Promise<{ ok: true; id: string } | { error: string }> {
  const text = content.trim();
  if (!text) return { error: "El mensaje está vacío." };
  if (text.length > 2000) return { error: "El mensaje es muy largo." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tenés que iniciar sesión." };

  // 30 mensajes por usuario cada 5 minutos — de sobra para una conversación
  // real, frena spam/flood del chat.
  const rl = await rateLimit("chat-message", 30, 300, user.id);
  if (!rl.ok) {
    return { error: "Estás mandando mensajes muy rápido. Esperá un momento." };
  }

  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      conversation_id: conversationId,
      sender_id: user.id,
      content: text,
    })
    .select("id")
    .single();
  if (error) return { error: error.message };

  await notifyChatMessage(conversationId, user.id, text);
  return { ok: true, id: data.id };
}
