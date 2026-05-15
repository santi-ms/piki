import "server-only";

// Light Resend wrapper. No SDK dependency — just fetch the HTTP API. If
// RESEND_API_KEY is not configured, every call silently no-ops so the
// surrounding flows (approval, signup) don't break in dev.
const API_URL = "https://api.resend.com/emails";
const FROM = "Piki <hola@piki.ar>";

export type SendEmailInput = {
  to: string;
  subject: string;
  html: string;
};

export async function sendEmail(input: SendEmailInput): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn(
      `[email] RESEND_API_KEY not set — skipped: ${input.subject} → ${input.to}`,
    );
    return;
  }
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM,
        to: input.to,
        subject: input.subject,
        html: input.html,
      }),
    });
    if (!res.ok) {
      const body = await res.text();
      console.error(
        `[email] Resend ${res.status} sending '${input.subject}' to ${input.to}: ${body}`,
      );
    }
  } catch (e) {
    // Don't bubble errors — email failure shouldn't break the user-facing flow.
    console.error(`[email] Failed to send '${input.subject}': ${String(e)}`);
  }
}
