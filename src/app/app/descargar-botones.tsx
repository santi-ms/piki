"use client";

import { useCallback, useState } from "react";
import { Copy, Check, MoreVertical } from "@/components/icons";
import type { Entorno } from "./plataforma";

const PLAY_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

const APP_STORE_URL =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";

const ESTA_PAGINA = "https://piki.ar/app";

// intent:// le pide a Android que abra la Play Store de verdad en vez de
// renderizar su web, que dentro de un navegador embebido no puede instalar
// nada. Es un esquema exclusivo de Android: en iOS no significa nada, por eso
// sólo se usa cuando el servidor ya confirmó que del otro lado hay un Android.
//
// S.browser_fallback_url es adónde cae Android si no puede resolverlo. Sin
// eso, un intent bloqueado no hace absolutamente nada y el botón parece roto.
const ANDROID_INTENT =
  "intent://details?id=ar.piki.app#Intent;scheme=market;package=com.android.vending;" +
  `S.browser_fallback_url=${encodeURIComponent(PLAY_URL)};end`;

// iOS tiene el mismo problema que Android por otro camino: si a la dirección
// https de la App Store la pide un iPhone, Apple responde un 301 hacia
// itms-appss://, o sea que igual termina en un esquema propio que el navegador
// embebido puede bloquear. Apuntar directo al esquema ahorra el rebote y le da
// la mejor chance al toque del usuario, que es la navegación que los WebView
// menos filtran.
const IOS_SCHEME = "itms-apps://apps.apple.com/ar/app/id6792893418";

export function DescargarBotones({ plataforma, embebido }: Entorno) {
  const [copiado, setCopiado] = useState(false);

  const copiar = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(ESTA_PAGINA);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso de portapapeles no hay nada que hacer desde acá; la
      // dirección igual está escrita en el aviso para copiarla a mano.
    }
  }, []);

  const esAndroid = plataforma === "android";
  const esIOS = plataforma === "ios";
  const esEscritorio = plataforma === "escritorio";

  return (
    <>
      {/* Las dos plataformas terminan en un esquema propio para abrir la
          tienda —intent:// en Android, itms-apps:// en iOS, adonde Apple
          redirige sola su propia dirección https— y el navegador embebido
          puede cortar ese último salto en cualquiera de las dos. */}
      {embebido && !esEscritorio && (
        <div className="w-full rounded-2xl bg-primary-container text-on-primary-container px-5 py-4 text-left">
          <p className="text-label-lg font-bold mb-2">
            Si el botón no abre la tienda
          </p>
          <p className="text-body-sm mb-3">
            Estás dentro del navegador de Instagram y a veces no deja salir.
            Tocá los tres puntitos{" "}
            <MoreVertical className="inline size-4 -mt-0.5" /> y elegí{" "}
            <b>
              {esIOS
                ? "«Abrir en el navegador»"
                : "«Abrir en Chrome»"}
            </b>
            , o copiá el enlace y pegalo ahí.
          </p>
          <button
            type="button"
            onClick={copiar}
            className="inline-flex items-center gap-2 bg-on-primary-container text-on-primary font-bold px-4 py-2.5 rounded-full text-label-lg"
          >
            {copiado ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copiado ? "¡Copiado!" : "Copiar el enlace"}
          </button>
        </div>
      )}

      {esIOS ? (
        <>
          <a
            href={IOS_SCHEME}
            className="w-full inline-flex items-center justify-center gap-3 bg-on-surface text-on-primary font-bold py-5 px-8 rounded-full text-body-lg shadow-card"
          >
            <AppleLogo className="size-6 shrink-0" />
            Descargar para iPhone
          </a>
          {/* Si el esquema queda bloqueado no pasa nada al tocar, y sin esta
              salida la página parece rota. La dirección https al menos deja
              ver la ficha. */}
          <a
            href={APP_STORE_URL}
            className="text-label-lg text-on-surface-variant underline underline-offset-4"
          >
            ¿No se abrió? Probá con este otro enlace
          </a>
        </>
      ) : (
        <a
          href={esAndroid ? ANDROID_INTENT : PLAY_URL}
          className="w-full inline-flex items-center justify-center gap-3 bg-on-surface text-on-primary font-bold py-5 px-8 rounded-full text-body-lg shadow-card"
        >
          <PlayLogo className="size-6 shrink-0" />
          Descargar para Android
        </a>
      )}

      {/* La otra tienda queda como enlace secundario, no como botón: sirve
          para el que abre la página en la computadora y la quiere pasar. */}
      {!esIOS && (
        <a
          href={APP_STORE_URL}
          className="text-label-lg font-semibold text-on-surface-variant"
        >
          ¿Tenés iPhone? Descargala acá
        </a>
      )}
      {esIOS && (
        <a
          href={PLAY_URL}
          className="text-label-lg font-semibold text-on-surface-variant"
        >
          ¿Android? Descargala acá
        </a>
      )}
    </>
  );
}

// Los logos van inline y no desde icons.tsx porque ese archivo es un barrel de
// lucide, que no incluye marcas (su `Apple` es la fruta).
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

function AppleLogo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 384 512" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
    </svg>
  );
}
