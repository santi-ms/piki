"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Script from "next/script";
import { useRouter } from "next/navigation";
import { Capacitor } from "@capacitor/core";
import { SocialLogin } from "@capgo/capacitor-social-login";
import { createClient } from "@/lib/supabase/client";
import { Loader2 } from "@/components/icons";

// Google Identity Services (GIS) + signInWithIdToken. We use the One Tap
// programmatic API (id.prompt()) instead of renderButton because:
//   - renderButton opens a regular OAuth popup window, which on some
//     browsers ends up as a full new tab — feels broken.
//   - prompt() with FedCM enabled shows an in-browser dropdown overlay,
//     same UX as e.g. doculex.com.ar.
// Either way the consent screen shows "piki.ar" (not supabase.co)
// because the token flow never bounces through Supabase's hostname.

type PromptNotification = {
  isNotDisplayed: () => boolean;
  isSkippedMoment: () => boolean;
  isDismissedMoment: () => boolean;
  getNotDisplayedReason: () => string;
  getSkippedReason: () => string;
  getDismissedReason: () => string;
};

type GoogleId = {
  initialize: (config: {
    client_id: string;
    callback: (resp: { credential: string }) => void;
    nonce: string;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
    itp_support?: boolean;
  }) => void;
  prompt: (cb?: (n: PromptNotification) => void) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: string;
      theme?: string;
      size?: string;
      text?: string;
      shape?: string;
      logo_alignment?: string;
      width?: number;
      locale?: string;
    },
  ) => void;
};

declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } };
  }
}

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
// Client ID de tipo "iOS" (bundle ID ar.piki.app) — distinto del de Android.
// El plugin lo necesita para iOS porque ahí usa el SDK nativo de Google
// Sign-In (GIDSignIn), que valida contra un cliente atado al bundle ID, no
// a un SHA-1 de firma como Android.
const IOS_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID;

export function GoogleAuthButton({ next }: { next?: string }) {
  const router = useRouter();
  const [scriptReady, setScriptReady] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showFallback, setShowFallback] = useState(false);
  // Google bloquea su SDK de Identity Services (el <Script> de más abajo)
  // dentro de WebViews embebidos como el que usa la app nativa vía Capacitor
  // — por seguridad anti-phishing, falla con "disallowed_useragent" y nunca
  // inicializa window.google. Por eso en nativo se usa un flujo totalmente
  // distinto: el plugin @capgo/capacitor-social-login, que dispara el picker
  // de cuentas de Google a nivel del sistema operativo (Credential Manager),
  // no un script web. Arranca en false (igual que en el server, que no tiene
  // Capacitor) para no generar un mismatch de hidratación, y se corrige
  // apenas monta.
  const [isNative, setIsNative] = useState(false);
  const [nativeReady, setNativeReady] = useState(false);
  useEffect(() => {
    const native = Capacitor.isNativePlatform();
    setIsNative(native);
    if (!native || !CLIENT_ID) return;
    // iOS usa el SDK nativo de Google (GIDSignIn) con su propio Client ID
    // atado al bundle ID — Android sigue usando Credential Manager con el
    // webClientId de siempre.
    const isIOS = Capacitor.getPlatform() === "ios";
    if (isIOS && !IOS_CLIENT_ID) {
      console.error(
        "[google-auth] Falta NEXT_PUBLIC_GOOGLE_IOS_CLIENT_ID para iOS.",
      );
      return;
    }
    const googleConfig = isIOS
      ? { iOSClientId: IOS_CLIENT_ID!, iOSServerClientId: CLIENT_ID }
      : { webClientId: CLIENT_ID };
    SocialLogin.initialize({ google: googleConfig })
      .then(() => setNativeReady(true))
      .catch((err) => {
        console.error("[google-auth] SocialLogin.initialize falló:", err);
      });
  }, []);
  const fallbackRef = useRef<HTMLDivElement>(null);
  const nonceRef = useRef<{ raw: string; hashed: string } | null>(null);
  const initialisedRef = useRef(false);
  // Latest `next` value so the callback (registered once) sees current value.
  const nextRef = useRef(next);
  nextRef.current = next;

  // Intercambia un ID token de Google por una sesión de Supabase. El nonce
  // es opcional a nivel de tipo porque Supabase no lo exige, pero tanto el
  // flujo web como el nativo lo generan y lo pasan siempre (protección
  // contra replay).
  const signInWithGoogleToken = useCallback(
    async (token: string, nonce?: string) => {
      setError(null);
      setPending(true);
      try {
        const supabase = createClient();
        const { data, error: signInError } =
          await supabase.auth.signInWithIdToken({
            provider: "google",
            token,
            nonce,
          });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        const target = await resolveTarget(data.user?.id, nextRef.current);
        router.refresh();
        router.push(target);
      } finally {
        setPending(false);
      }
    },
    [router],
  );

  const handleCredential = useCallback(
    (credential: string) => {
      if (!nonceRef.current) return;
      signInWithGoogleToken(credential, nonceRef.current.raw);
    },
    [signInWithGoogleToken],
  );

  const handleNativeSignIn = useCallback(async () => {
    setError(null);
    try {
      // Sin scopes: pedirlos activa el flujo de autorización OAuth del
      // plugin, que exige modificar MainActivity nativamente. No hace
      // falta acá — email/nombre/foto ya vienen en el ID token.
      const raw = crypto.randomUUID();
      const hashed = await sha256(raw);
      const res = await SocialLogin.login({
        provider: "google",
        options: { nonce: hashed },
      });
      const idToken =
        res.provider === "google" && res.result?.responseType === "online"
          ? res.result.idToken
          : undefined;
      if (!idToken) {
        setError("No pudimos obtener tu cuenta de Google. Probá de nuevo.");
        return;
      }
      await signInWithGoogleToken(idToken, raw);
    } catch (err) {
      console.error("[google-auth] SocialLogin.login falló:", err);
      setError("No pudimos iniciar sesión con Google. Probá de nuevo.");
    }
  }, [signInWithGoogleToken]);

  useEffect(() => {
    if (
      !scriptReady ||
      !window.google ||
      !CLIENT_ID ||
      initialisedRef.current
    ) {
      return;
    }
    initialisedRef.current = true;

    (async () => {
      const raw = crypto.randomUUID();
      const hashed = await sha256(raw);
      nonceRef.current = { raw, hashed };

      window.google!.accounts.id.initialize({
        client_id: CLIENT_ID,
        nonce: hashed,
        callback: ({ credential }) => handleCredential(credential),
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_prompt: true,
        itp_support: true,
      });
    })();
  }, [scriptReady, handleCredential]);

  const triggerPrompt = useCallback(() => {
    if (!window.google || !CLIENT_ID) {
      setError("Google Sign-In no está disponible.");
      return;
    }
    setError(null);
    window.google.accounts.id.prompt((notification) => {
      if (
        notification.isNotDisplayed?.() ||
        notification.isSkippedMoment?.()
      ) {
        // One Tap suppressed (third-party cookies blocked, FedCM unavailable,
        // cooldown after dismissals, etc.). Fall back to the official button
        // which opens a popup — uglier but reliable.
        setShowFallback(true);
      }
    });
  }, []);

  // Render Google's official button into the fallback container when the
  // user lands in the "One Tap won't show" branch.
  useEffect(() => {
    if (
      !showFallback ||
      !window.google ||
      !fallbackRef.current ||
      !CLIENT_ID
    ) {
      return;
    }
    fallbackRef.current.innerHTML = "";
    window.google.accounts.id.renderButton(fallbackRef.current, {
      type: "standard",
      theme: "outline",
      size: "large",
      text: "continue_with",
      shape: "pill",
      logo_alignment: "left",
      width: 320,
      locale: "es",
    });
  }, [showFallback]);

  if (isNative) {
    return (
      <>
        <button
          type="button"
          onClick={handleNativeSignIn}
          disabled={!nativeReady || pending}
          className="w-full bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container-low text-on-surface font-semibold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70 transition-colors"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <GoogleIcon className="size-5" />
          )}
          Continuar con Google
        </button>
        {error && (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-2">
            {error}
          </p>
        )}
        <div className="flex items-center gap-3 my-5 text-label-md text-on-surface-variant">
          <span className="flex-1 h-px bg-outline-variant/60" />
          <span>o con tu email</span>
          <span className="flex-1 h-px bg-outline-variant/60" />
        </div>
      </>
    );
  }

  if (!CLIENT_ID) {
    return (
      <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
        Falta configurar NEXT_PUBLIC_GOOGLE_CLIENT_ID.
      </p>
    );
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptReady(true)}
      />
      {showFallback ? (
        <div ref={fallbackRef} className="flex justify-center min-h-[44px]" />
      ) : (
        <button
          type="button"
          onClick={triggerPrompt}
          disabled={!scriptReady || pending}
          className="w-full bg-surface-container-lowest border border-outline-variant/60 hover:bg-surface-container-low text-on-surface font-semibold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70 transition-colors"
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <GoogleIcon className="size-5" />
          )}
          Continuar con Google
        </button>
      )}
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-2">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 my-5 text-label-md text-on-surface-variant">
        <span className="flex-1 h-px bg-outline-variant/60" />
        <span>o con tu email</span>
        <span className="flex-1 h-px bg-outline-variant/60" />
      </div>
    </>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.611 20.083H42V20H24v8h11.303c-1.649 4.657-6.08 8-11.303 8-6.627 0-12-5.373-12-12s5.373-12 12-12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 12.955 4 4 12.955 4 24s8.955 20 20 20 20-8.955 20-20c0-1.341-.138-2.65-.389-3.917z"
      />
      <path
        fill="#FF3D00"
        d="M6.306 14.691l6.571 4.819C14.655 15.108 18.961 12 24 12c3.059 0 5.842 1.154 7.961 3.039l5.657-5.657C34.046 6.053 29.268 4 24 4 16.318 4 9.656 8.337 6.306 14.691z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.166 0 9.86-1.977 13.409-5.192l-6.19-5.238C29.211 35.091 26.715 36 24 36c-5.202 0-9.619-3.317-11.283-7.946l-6.522 5.025C9.505 39.556 16.227 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.611 20.083H42V20H24v8h11.303c-.792 2.237-2.231 4.166-4.087 5.571l.003-.002 6.19 5.238C36.971 39.205 44 34 44 24c0-1.341-.138-2.65-.389-3.917z"
      />
    </svg>
  );
}

async function sha256(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function resolveTarget(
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
