"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { X, ChevronRight } from "@/components/icons";

const PLAY_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

const DISMISSED_KEY = "piki:android-app-dismissed-at";
const DISMISS_COUNT_KEY = "piki:android-app-dismissed-count";
// Más corto que el de la PWA (7 días) a propósito: mientras dure la prueba
// cerrada necesitamos que la gente efectivamente instale, y con una semana de
// silencio la mayoría no vuelve a ver el cartel nunca.
const DISMISSED_TTL_MS = 3 * 24 * 60 * 60 * 1000;
// Tres "no" alcanzan para entender la respuesta. A partir del cuarto el cartel
// no vuelve más; el enlace sigue disponible en Perfil para el que se arrepienta
// (ver AndroidAppRow). Sin este tope, insistir cada 3 días no tiene final.
const MAX_DISMISSALS = 3;

// Mostrar o no depende de cosas que sólo existen en el navegador (userAgent,
// Capacitor, localStorage) mientras que el servidor renderiza siempre "no".
// Con useState + useEffect eso es un setState dentro de un efecto, que el lint
// rechaza; useSyncExternalStore es la vía prevista: React usa el snapshot del
// servidor durante la hidratación y recién después consulta el del cliente,
// así que tampoco hay desajuste de hidratación.
const listeners = new Set<() => void>();
// El descarte de esta sesión. Con localStorage bloqueado (modo privado) es lo
// único que hace que el cartel se vaya al tocar la X.
let dismissedNow = false;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

// Android y por navegador. Que además convenga invitarlo (Gmail, y que no la
// tenga instalada ya) lo decide el servidor y llega como `enabled`.
function isAndroidBrowser(): boolean {
  // Ya está usando la app nativa: no tiene nada que instalar.
  if (Capacitor.isNativePlatform()) return false;
  return /Android/i.test(navigator.userAgent);
}

function shouldShowBanner(): boolean {
  if (dismissedNow) return false;
  if (!isAndroidBrowser()) return false;
  try {
    if (Number(localStorage.getItem(DISMISS_COUNT_KEY) ?? 0) >= MAX_DISMISSALS) {
      return false;
    }
    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    return !dismissedAt || Date.now() - dismissedAt >= DISMISSED_TTL_MS;
  } catch {
    return true;
  }
}

const COPY = {
  customer: {
    title: "Piki ya está en Android",
    body: "Instalá la app y enterate al instante cuando tu pedido sale para tu casa.",
  },
  rider: {
    title: "La app del rider en Android",
    body: "Instalala y te avisa de los pedidos nuevos al toque, aunque tengas el celular bloqueado.",
  },
  business: {
    title: "Piki en tu celular",
    body: "Instalá la app y te suena cada pedido nuevo, aunque tengas el panel cerrado.",
  },
} as const;

export function AndroidAppBanner({
  enabled,
  variant = "customer",
}: {
  enabled: boolean;
  // El panel del rider no tiene barra inferior, así que ahí el cartel baja
  // hasta el borde en vez de dejar el hueco de la nav.
  variant?: keyof typeof COPY;
}) {
  const visible = useSyncExternalStore(subscribe, shouldShowBanner, () => false);

  // Tocar "Instalar" no es un "no": esconde el cartel por los 3 días de
  // siempre pero no gasta uno de los tres rechazos. Si la instalación se
  // concreta el cartel ya no vuelve por otro lado — al abrir la app nativa
  // queda el token de FCM y el servidor deja de mandar `enabled`.
  const postpone = useCallback(() => {
    dismissedNow = true;
    try {
      localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    } catch {
      // Sin storage el descarte no sobrevive a la recarga, pero el cartel
      // igual desaparece ahora.
    }
    for (const onChange of listeners) onChange();
  }, []);

  const dismiss = useCallback(() => {
    try {
      const count = Number(localStorage.getItem(DISMISS_COUNT_KEY) ?? 0);
      localStorage.setItem(DISMISS_COUNT_KEY, String(count + 1));
    } catch {
      // idem
    }
    postpone();
  }, [postpone]);

  if (!enabled || !visible) return null;

  return (
    <div
      className={`fixed inset-x-3 md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm z-40 ${
        variant === "rider" ? "bottom-4" : "bottom-[var(--piki-nav-h)]"
      }`}
    >
      <div className="bg-on-surface text-on-primary rounded-2xl shadow-floating p-4 flex items-start gap-3">
        <PlayLogo className="size-8 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-body-md font-bold mb-1">{COPY[variant].title}</p>
          <p className="text-body-sm">{COPY[variant].body}</p>
          <a
            href={PLAY_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={postpone}
            className="mt-3 inline-flex items-center bg-primary text-on-primary font-bold px-4 py-2 rounded-full text-body-sm"
          >
            Instalar desde Google Play
          </a>
          {/* Acá iba un aviso de "estamos en beta: entrá con la misma cuenta de
              Google". Tenía sentido durante la prueba cerrada, cuando la ficha
              sólo abría para los correos cargados como verificadores. La app
              salió a producción: cualquiera la instala con cualquier cuenta, y
              la palabra "beta" al lado del botón de instalar sólo frenaba. */}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar"
          className="-mt-1 -mr-1 p-1"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/**
 * La casa fija del enlace, para la pantalla de Perfil.
 *
 * El cartel se puede cerrar y después de tres veces no vuelve nunca más. Sin
 * esto, quien lo cerró y más adelante quiere la app no tiene de dónde sacarla:
 * la ficha de Play no se puede buscar mientras la prueba sea cerrada, sólo se
 * llega por el link directo. Acá no hay X ni contador — está y punto.
 */
export function AndroidAppRow({ enabled }: { enabled: boolean }) {
  const isAndroid = useSyncExternalStore(
    subscribe,
    isAndroidBrowser,
    () => false,
  );

  if (!enabled || !isAndroid) return null;

  return (
    <a
      href={PLAY_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-between gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card mb-4 animate-slide-up"
      style={{ animationDelay: "160ms" }}
    >
      <span className="flex items-center gap-3">
        <span className="size-9 rounded-full bg-primary/10 flex items-center justify-center">
          <PlayLogo className="size-5" />
        </span>
        <span>
          <span className="block text-body-md font-bold text-on-surface">
            Descargá la app
          </span>
          <span className="block text-label-md text-on-surface-variant">
            Entrá a Google Play con la misma cuenta que usás en Piki
          </span>
        </span>
      </span>
      <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
    </a>
  );
}

// El logo va inline y no desde icons.tsx por el mismo motivo que el de Apple en
// app-store-button.tsx: ese archivo es un barrel de lucide y no trae marcas.
function PlayLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <path
        fill="#00D3FF"
        d="M47.6 18.9C40.2 26.1 36 37.1 36 51.4v409.2c0 14.3 4.2 25.3 11.6 32.5l1.4 1.3L278.3 265v-5.4L49 30.2l-1.4-11.3z"
      />
      <path
        fill="#FFCE00"
        d="M354.7 341.5L278.3 265v-5.4l76.5-76.5 1.7 1L447 235.7c26 14.8 26 39 0 53.8l-90.5 51.4-1.8.6z"
      />
      <path
        fill="#FF3A44"
        d="M356.5 340.8L278.3 262.3 47.6 493c8.6 9.1 22.7 10.2 38.7 1.1l270.2-153.3z"
      />
      <path
        fill="#00D66F"
        d="M356.5 183.8L86.3 30.5C70.3 21.4 56.2 22.5 47.6 31.6l230.7 230.7 78.2-78.5z"
      />
    </svg>
  );
}
