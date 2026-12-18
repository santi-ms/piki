"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { createClient } from "@/lib/supabase/client";
import {
  ensureSocialLoginInit,
  sha256,
  resolveTarget,
  tokenTieneNonce,
} from "@/lib/social-login";
import { Loader2 } from "@/components/icons";

// La plataforma no cambia mientras la página está abierta. En el servidor no
// hay Capacitor, así que arranca en false y se corrige al hidratar sin mismatch.
const noSubscribe = () => () => {};
const isIOSPlatform = () => Capacitor.getPlatform() === "ios";
const serverIsIOS = () => false;

// "Iniciar sesión con Apple" — SOLO iOS nativo.
//
// Apple (guía 4.8 de App Review) exige que una app que ofrece login de
// terceros (acá, Google) ofrezca también Sign in with Apple como opción
// equivalente. En iOS el flujo es nativo (AuthenticationServices): abre la
// hoja del sistema y devuelve un idToken firmado con el Bundle ID
// (ar.piki.app), que canjeamos por una sesión de Supabase vía
// signInWithIdToken (provider "apple"). El Bundle ID está cargado en el
// proveedor Apple de Supabase (campo Client IDs) para que valide el token.
//
// En web y Android el botón no se renderiza: ahí Apple usaría el flujo web de
// OAuth (Service ID + Key .p8), que no configuramos. Apple solo revisa la app
// de iPhone/iPad, así que con el modo nativo alcanza para cumplir la 4.8.
export function AppleAuthButton({ next }: { next?: string }) {
  const router = useRouter();
  const isIOS = useSyncExternalStore(noSubscribe, isIOSPlatform, serverIsIOS);
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Último `next` para que el handler (creado una vez) vea el valor actual.
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  useEffect(() => {
    // getPlatform() es "ios" | "android" | "web". El botón es exclusivo de iOS.
    if (!isIOS) return;
    ensureSocialLoginInit()
      .then(() => setReady(true))
      .catch((err) => {
        console.error("[apple-auth] SocialLogin.initialize falló:", err);
      });
  }, [isIOS]);

  const handleSignIn = useCallback(async () => {
    setError(null);
    setPending(true);
    try {
      // A Apple se le pasa el nonce ya hasheado (SHA-256); a Supabase el
      // crudo, que lo re-hashea para comparar contra el claim del token.
      const raw = crypto.randomUUID();
      const hashed = await sha256(raw);
      const res = await SocialLogin.login({
        provider: "apple",
        options: { scopes: ["email", "name"], nonce: hashed },
      });
      const idToken =
        res.provider === "apple" ? (res.result?.idToken ?? undefined) : undefined;
      if (!idToken) {
        setError("No pudimos obtener tu cuenta de Apple. Probá de nuevo.");
        return;
      }
      const supabase = createClient();
      const { data, error: signInError } =
        await supabase.auth.signInWithIdToken({
          provider: "apple",
          token: idToken,
          // Sólo si el token lo trae. El plugin nativo no siempre reenvía el
          // nonce a Apple, y mandárselo a Supabase igual corta el login con
          // "Passed nonce and nonce in id_token either both exist or not".
          ...(tokenTieneNonce(idToken) ? { nonce: raw } : {}),
        });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      const target = await resolveTarget(data.user?.id, nextRef.current);
      router.refresh();
      router.push(target);
    } catch (err) {
      // Si el usuario cierra la hoja nativa de Apple, el plugin rechaza — no
      // es un error real, pero mostramos un mensaje suave por las dudas.
      console.error("[apple-auth] SocialLogin.login falló:", err);
      setError("No pudimos iniciar sesión con Apple. Probá de nuevo.");
    } finally {
      setPending(false);
    }
  }, [router]);

  // En web/Android no renderiza nada: el login sigue igual que siempre.
  if (!isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={handleSignIn}
        disabled={!ready || pending}
        className="w-full bg-black text-white border border-white/15 hover:bg-neutral-900 font-semibold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70 transition-colors mb-3"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <AppleIcon className="size-5" />
        )}
        Continuar con Apple
      </button>
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-3">
          {error}
        </p>
      )}
    </>
  );
}

function AppleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M16.365 1.43c0 1.14-.417 2.2-1.11 2.99-.75.85-1.98 1.51-3.02 1.43-.13-1.1.42-2.27 1.09-3.01.75-.83 2.06-1.46 3.04-1.4zM20.5 17.02c-.55 1.27-.82 1.84-1.53 2.97-.99 1.57-2.39 3.53-4.12 3.54-1.54.02-1.94-1-4.03-.99-2.09.01-2.53 1.01-4.07.99-1.73-.02-3.05-1.79-4.04-3.36C-.02 16.51-.32 11.9 1.68 9.4c1-1.28 2.58-2.09 4.07-2.09 1.52 0 2.47 1 3.73 1 1.22 0 1.96-1 3.72-1 1.33 0 2.74.73 3.74 1.98-3.29 1.8-2.75 6.5.56 7.73z" />
    </svg>
  );
}
