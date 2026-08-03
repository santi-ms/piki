"use client";

import { useCallback, useSyncExternalStore } from "react";
import { Capacitor } from "@capacitor/core";
import { X } from "@/components/icons";

const PLAY_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

const DISMISSED_KEY = "piki:android-app-dismissed-at";
// Más corto que el de la PWA (7 días) a propósito: mientras dure la prueba
// cerrada necesitamos que la gente efectivamente instale, y con una semana de
// silencio la mayoría no vuelve a ver el cartel nunca.
const DISMISSED_TTL_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Invita a instalar la app de Android desde Google Play.
 *
 * Mientras Piki esté en prueba cerrada, la ficha de Play sólo abre para quien
 * tiene su correo en la lista de verificadores — y esa lista se armó con los
 * Gmail de `auth.users`. Por eso el layout decide `enabled` mirando el mail de
 * la sesión: mostrarle esto a alguien que no está en la lista lo manda a un
 * "no se encontró la app" y queda peor que no invitarlo.
 */
// Si mostrar el cartel depende de cosas que sólo existen en el navegador
// (userAgent, Capacitor, localStorage) y el servidor renderiza siempre "no".
// Con useState + useEffect eso es un setState dentro del efecto, que el lint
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

function shouldShow(): boolean {
  if (dismissedNow) return false;
  // Ya está usando la app nativa: no tiene nada que instalar.
  if (Capacitor.isNativePlatform()) return false;
  if (!/Android/i.test(navigator.userAgent)) return false;
  try {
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
} as const;

export function AndroidAppBanner({
  enabled,
  variant = "customer",
}: {
  enabled: boolean;
  // El panel del rider no tiene barra inferior, así que el cartel baja hasta
  // el borde en vez de dejar el hueco de la nav.
  variant?: keyof typeof COPY;
}) {
  const visible = useSyncExternalStore(subscribe, shouldShow, () => false);

  const dismiss = useCallback(() => {
    dismissedNow = true;
    try {
      localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    } catch {
      // Sin storage el descarte no sobrevive a la recarga, pero el cartel
      // igual desaparece ahora.
    }
    for (const onChange of listeners) onChange();
  }, []);

  if (!enabled || !visible) return null;

  return (
    <div
      className={`fixed inset-x-3 md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm z-40 ${
        variant === "rider" ? "bottom-4" : "bottom-20"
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
            onClick={dismiss}
            className="mt-3 inline-flex items-center bg-primary text-on-primary font-bold px-4 py-2 rounded-full text-body-sm"
          >
            Instalar desde Google Play
          </a>
          {/* La ficha abre con la cuenta de Google del teléfono, que no siempre
              es la misma con la que se registraron en Piki. Sin este aviso el
              error de Play no se entiende. */}
          <p className="text-label-md mt-2 opacity-80">
            Estamos en beta: entrá con la misma cuenta de Google que usás en
            Piki.
          </p>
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
