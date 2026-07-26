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

// Banner that replaces the browser's hidden 'Add to home screen' affordance
// with a visible install CTA. Triggers on the `beforeinstallprompt` event
// (Chrome / Edge / Android). Safari iOS doesn't fire it, so we fall back to
// an instructive banner there.
export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [isIos, setIsIos] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    // App nativa (Capacitor, App Store / Play Store): ya está instalada, y su
    // WebView NO reporta display-mode standalone — reporta "browser" y su
    // user-agent dice iPhone/Safari, así que sin este chequeo caía en la rama
    // de iOS y le explicaba a alguien que ya tiene la app cómo instalarla.
    if (Capacitor.isNativePlatform()) return;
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

    const ua = navigator.userAgent.toLowerCase();
    const safariIos = /iphone|ipad|ipod/.test(ua) && !/crios|fxios/.test(ua);
    if (safariIos) {
      setIsIos(true);
      setHidden(false);
      return;
    }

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
    <div className="fixed bottom-20 inset-x-3 md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm z-40">
      <div className="bg-on-surface text-on-primary rounded-2xl shadow-floating p-4 flex items-start gap-3">
        <div className="text-3xl">📲</div>
        <div className="flex-1 min-w-0">
          <p className="text-body-md font-bold mb-1">Instalá Piki</p>
          {isIos ? (
            <p className="text-body-sm text-on-primary/80">
              Tocá <strong>Compartir</strong> en Safari y elegí{" "}
              <strong>&ldquo;Agregar a inicio&rdquo;</strong>. Vas a tener
              Piki como una app, sin la barra del navegador.
            </p>
          ) : (
            <p className="text-body-sm text-on-primary/80">
              Tenela siempre a mano y recibí notificaciones aunque cierres
              el navegador.
            </p>
          )}
          {!isIos && (
            <button
              type="button"
              onClick={install}
              className="mt-3 bg-primary text-on-primary font-bold px-4 py-2 rounded-full text-body-sm"
            >
              Instalar ahora
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Cerrar"
          className="text-on-primary/70 hover:text-on-primary -mt-1 -mr-1 p-1"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
