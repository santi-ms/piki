import "server-only";

// Aviso por Telegram a un admin de Piki. Es API oficial de Telegram (gratis,
// instantánea y sin riesgo de baneo como WAHA/WhatsApp), así que la usamos para
// avisos de operación críticos — hoy: pedido que quedó sin rider online.
//
// Config por env (cargar en Vercel):
//   TELEGRAM_BOT_TOKEN     — token del bot (de @BotFather)
//   TELEGRAM_ADMIN_CHAT_ID — chat id del admin que recibe los avisos
//
// Best-effort: si falta la config o Telegram no responde, sólo se loguea y
// nunca se traba el flujo del pedido que llamó a esta función. Bounded a 5s.
export async function sendTelegramToAdmin(text: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (!token || !chatId) return;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
        signal: controller.signal,
      },
    );
    if (!res.ok) {
      console.error("sendTelegramToAdmin: Telegram respondió", res.status);
    }
  } catch (err) {
    console.error("sendTelegramToAdmin failed", err);
  } finally {
    clearTimeout(timeout);
  }
}
