import "server-only";
import { headers } from "next/headers";

// Verifies a Turnstile token against Cloudflare's siteverify endpoint.
// Returns true if the token is valid OR if Turnstile isn't configured
// (so local/dev keeps working without the env var). Best-effort: any
// transient error is treated as a soft failure (returns true) so a
// Cloudflare outage doesn't take down our login.
export async function verifyTurnstile(token: string | null | undefined): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const isProd = process.env.NODE_ENV === "production";

  if (!secret) {
    // Not configured. In production this is a misconfig — fail closed so
    // an env-var missing doesn't silently disable our anti-abuse layer.
    // In dev (no secret on purpose) we let it pass so local flows work.
    if (isProd) {
      console.error("verifyTurnstile: TURNSTILE_SECRET_KEY not set in prod");
      return false;
    }
    return true;
  }
  if (!token) return false;

  try {
    const h = await headers();
    const ip =
      h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? h.get("x-real-ip") ?? "";

    const body = new URLSearchParams({
      secret,
      response: token,
      ...(ip ? { remoteip: ip } : {}),
    });
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body },
    );
    if (!res.ok) {
      console.error("turnstile verify HTTP", res.status);
      // En prod no permitimos bypass por outage de CF (un atacante bloquea
      // CF y entra sin captcha). En dev sí pasa.
      return !isProd;
    }
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) {
      console.warn("turnstile rejected", data["error-codes"]);
      return false;
    }
    return true;
  } catch (e) {
    console.error("turnstile verify error", e);
    return !isProd;
  }
}
