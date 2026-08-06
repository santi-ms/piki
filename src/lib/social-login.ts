"use client";

import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { createClient } from "@/lib/supabase/client";

// Inicialización centralizada de @capgo/capacitor-social-login para la app
// nativa. Antes el botón de Google llamaba a SocialLogin.initialize por su
// cuenta; al sumar Apple eso pasaba a ser riesgoso, porque dos initialize
// (uno por proveedor) podían pisarse y dejar uno sin configurar. Acá el init
// corre UNA sola vez con todos los proveedores que aplican a la plataforma,
// y los dos botones esperan la misma promesa.

// Client ID "web" (usado como webClientId en Android y como iOSServerClientId
// en iOS) y Client ID "iOS" (atado al bundle ID ar.piki.app) para el SDK
// nativo de Google en iOS (GIDSignIn).
const GOOGLE_WEB_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_IOS_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID;

let initPromise: Promise<void> | null = null;

export function ensureSocialLoginInit(): Promise<void> {
  if (initPromise) return initPromise;
  const isIOS = Capacitor.getPlatform() === "ios";

  // Config de Google, replicando la lógica que ya usaba el botón: iOS usa el
  // SDK nativo (GIDSignIn) con un Client ID atado al bundle ID; Android usa
  // Credential Manager con el webClientId. Si en iOS falta el iOS Client ID,
  // omitimos Google (y lo logueamos) pero igual inicializamos Apple.
  let google:
    | { webClientId: string }
    | { iOSClientId: string; iOSServerClientId: string }
    | undefined;
  if (GOOGLE_WEB_CLIENT_ID) {
    if (isIOS) {
      if (GOOGLE_IOS_CLIENT_ID) {
        google = {
          iOSClientId: GOOGLE_IOS_CLIENT_ID,
          iOSServerClientId: GOOGLE_WEB_CLIENT_ID,
        };
      } else {
        console.error(
          "[social-login] Falta NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID para iOS.",
        );
      }
    } else {
      google = { webClientId: GOOGLE_WEB_CLIENT_ID };
    }
  }

  // Usamos una const local (no `initPromise` directo) para el return: como el
  // closure del .catch reasigna initPromise, TypeScript no puede estrechar su
  // tipo (Promise<void> | null) después de asignarlo.
  const p = SocialLogin.initialize({
    ...(google ? { google } : {}),
    // Apple se inicializa SOLO en iOS: ahí el flujo es nativo
    // (AuthenticationServices) y valida con el Bundle ID, sin secret. En
    // Android/web usaría el flujo web de OAuth de Apple (Service ID + Key
    // .p8), que no configuramos — por eso se omite.
    ...(isIOS ? { apple: {} } : {}),
  }).catch((err) => {
    // Reseteamos ante fallo para permitir reintentar en el próximo click.
    initPromise = null;
    throw err;
  });
  initPromise = p;
  return p;
}

// SHA-256 en hex. Apple/Google reciben el nonce ya hasheado; a Supabase se le
// pasa el nonce crudo y él lo hashea para comparar (protección anti-replay).
export async function sha256(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * ¿El ID token trae el claim `nonce`?
 *
 * Supabase exige que el nonce esté en los dos lados o en ninguno: si se le
 * manda uno y el token no lo tiene, corta con "Passed nonce and nonce in
 * id_token either both exist or not" y el login queda muerto.
 *
 * Y pasa: Google no siempre devuelve el claim aunque se lo hayamos pedido al
 * inicializar — con FedCM (use_fedcm_for_prompt) se pierde en varios
 * navegadores. Antes de mandarlo, entonces, se mira si está.
 *
 * No debilita nada: cuando el token trae nonce se sigue validando igual que
 * siempre. El token va firmado por el proveedor y Supabase verifica esa firma
 * en los dos casos.
 */
export function tokenTieneNonce(idToken: string): boolean {
  try {
    const payload = idToken.split(".")[1];
    if (!payload) return false;
    // base64url → base64, y padding, que atob exige.
    const b64 = payload.replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="));
    return Boolean(JSON.parse(json)?.nonce);
  } catch {
    // Token ilegible: que decida el proveedor, no se manda nonce.
    return false;
  }
}

// Resuelve a dónde mandar al usuario después de loguear: respeta ?next si es
// una ruta interna segura; si no, manda a cada rol a su panel.
export async function resolveTarget(
  userId: string | undefined,
  next: string | undefined,
): Promise<string> {
  if (next && next.startsWith("/") && !next.startsWith("//")) return next;
  if (!userId) return "/inicio";
  const supabase = createClient();
  const { data } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", userId)
    .maybeSingle();
  const role = data?.role as string | undefined;
  if (role === "admin") return "/admin-piki";
  if (role === "business") return "/admin";
  if (role === "rider") return "/rider";
  return "/inicio";
}
