"use client";

import { useSyncExternalStore } from "react";

const PLAY_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

const APP_STORE_URL =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";

// La razón de ser de esta página. Un https://play.google.com abierto adentro
// del navegador de Instagram o WhatsApp se queda ahí: la web de Play no puede
// instalar nada y el sistema nunca ve el link, así que el botón "Instalar" no
// hace nada. El esquema intent:// sí sale del WebView — le pide a Android que
// abra la Play Store de verdad, indicándole el paquete a usar.
//
// Fuera de Android no significa nada, por eso el href se decide en el cliente.
const ANDROID_INTENT =
  "intent://details?id=ar.piki.app#Intent;scheme=market;package=com.android.vending;end";

// Sin listeners: la plataforma no cambia mientras la página está abierta. El
// Set vacío existe sólo para cumplir la firma de useSyncExternalStore, que es
// la forma de leer el userAgent sin hacer setState dentro de un efecto.
function subscribe() {
  return () => {};
}

function isAndroid() {
  return /Android/i.test(navigator.userAgent);
}

export function DescargarBotones() {
  const android = useSyncExternalStore(subscribe, isAndroid, () => false);

  return (
    <>
      <a
        href={android ? ANDROID_INTENT : PLAY_URL}
        className="w-full inline-flex items-center justify-center gap-3 bg-on-surface text-on-primary font-bold py-5 px-8 rounded-full text-body-lg shadow-card"
      >
        <PlayLogo className="size-6 shrink-0" />
        Descargar para Android
      </a>

      {/* Si el intent no prende — algunos navegadores internos lo bloquean —
          este enlace directo al menos deja la ficha abierta para copiar o
          compartir, y es el que sirve en una computadora. */}
      {android && (
        <a
          href={PLAY_URL}
          className="text-label-lg text-on-surface-variant underline underline-offset-4"
        >
          ¿No se abrió? Probá con este otro enlace
        </a>
      )}

      <a
        href={APP_STORE_URL}
        className="text-label-lg font-semibold text-on-surface-variant"
      >
        ¿Tenés iPhone? Descargala acá
      </a>
    </>
  );
}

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
