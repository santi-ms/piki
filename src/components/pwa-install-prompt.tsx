"use client";

import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { X } from "@/components/icons";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISSED_KEY = "piki:pwa-install-dismissed-at";
const DISMISSED_TTL_MS = 7 * 24 * 60 * 60 * 1000; // re-show after a week

// Banner que reemplaza el "agregar a pantalla de inicio" escondido del
// navegador por un botón de instalar visible. Sólo aparece cuando el navegador
// dispara `beforeinstallprompt` (Chrome / Edge / Android), o sea cuando la
// instalación es de un toque. En Safari de iOS no aparece nada.
export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // App nativa (Capacitor, App Store / Play Store): ya está instalada, y su
    // WebView NO reporta display-mode standalone — reporta "browser" y su
    // user-agent dice iPhone/Safari, así que sin este chequeo caía en la rama
    // de iOS y le explicaba a alguien que ya tiene la app cómo instalarla.
    if (Capacitor.isNativePlatform()) return;
    // En Android ya existe la app de verdad en Google Play, y AndroidAppBanner
    // la ofrece desde el mismo lugar de la pantalla. Dos carteles apilados
    // compitiendo por el mismo toque no ayudan a ninguno de los dos, y entre
    // "agregar a pantalla de inicio" y la app nativa gana la nativa.
    if (/Android/i.test(navigator.userAgent)) return;
    // Ya instalada como PWA. En iOS el display-mode no siempre alcanza:
    // navigator.standalone es la señal histórica de "agregada a inicio".
    const nav = navigator as Navigator & { standalone?: boolean };
    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      nav.standalone === true
    ) {
      return;
    }
    // Recently dismissed?
    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY) ?? 0);
    if (dismissedAt && Date.now() - dismissedAt < DISMISSED_TTL_MS) return;

    // En Safari de iOS no mostramos nada. El navegador no dispara
    // beforeinstallprompt, así que lo único que se podía hacer era un cartel
    // explicando "tocá Compartir y elegí Agregar a inicio": una instrucción no
    // pedida, encima de la pantalla, la primera vez que alguien entra. Además
    // ya no hace falta — Piki está en la App Store.

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setHidden(false);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setHidden(true);
      setDeferred(null);
    } else {
      dismiss();
    }
  };

  const dismiss = () => {
    localStorage.setItem(DISMISSED_KEY, Date.now().toString());
    setHidden(true);
  };

  if (hidden) return null;

  return (
    <div className="fixed bottom-[var(--piki-nav-h)] inset-x-3 md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm z-40">
      <div className="bg-on-surface text-on-primary rounded-2xl shadow-floating p-4 flex items-start gap-3">
        <div className="text-3xl">📲</div>
        <div className="flex-1 min-w-0">
          <p className="text-body-md font-bold mb-1">Instalá Piki</p>
          <p className="text-body-sm text-on-primary">
            Tenela siempre a mano y recibí notificaciones aunque cierres el
            navegador.
          </p>
          <button
            type="button"
            onClick={install}
            className="mt-3 bg-primary text-on-primary font-bold px-4 py-2 rounded-full text-body-sm"
          >
            Instalar ahora
          </button>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar"
          className="text-on-primary hover:text-on-primary -mt-1 -mr-1 p-1"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
