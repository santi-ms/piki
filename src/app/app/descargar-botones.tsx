"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { Copy, Check, MoreVertical } from "@/components/icons";

const PLAY_URL =
  process.env.NEXT_PUBLIC_PLAY_STORE_URL ??
  "https://play.google.com/store/apps/details?id=ar.piki.app";

const APP_STORE_URL =
  process.env.NEXT_PUBLIC_APP_STORE_URL ??
  "https://apps.apple.com/ar/app/piki-delivery-argentina/id6792893418";

const ESTA_PAGINA = "https://piki.ar/app";

// intent:// le pide a Android que abra la Play Store de verdad en vez de
// renderizar la web. Funciona en Chrome; el navegador interno de Instagram lo
// bloquea a propósito (Meta no quiere soltar al usuario), y por eso existe
// todo el bloque de instrucciones de abajo. Igual se deja: donde no está
// bloqueado, ahorra un paso.
//
// S.browser_fallback_url es la dirección a la que cae Android cuando no puede
// resolver el intent. Sin eso, un intent bloqueado no hace absolutamente nada
// y el botón parece roto.
const ANDROID_INTENT =
  "intent://details?id=ar.piki.app#Intent;scheme=market;package=com.android.vending;" +
  `S.browser_fallback_url=${encodeURIComponent(PLAY_URL)};end`;

// Sin listeners: ni la plataforma ni el navegador cambian mientras la página
// está abierta. El subscribe vacío existe para cumplir la firma de
// useSyncExternalStore, que es cómo se lee el userAgent sin hacer setState
// dentro de un efecto.
function subscribe() {
  return () => {};
}

function entorno() {
  const ua = navigator.userAgent;
  const android = /Android/i.test(ua);
  // Los navegadores embebidos que no dejan salir a la Play Store. Se detectan
  // por su marca en el userAgent; FB_IAB/FBAN/FBAV son los de Meta.
  const embebido = /Instagram|FBAN|FBAV|FB_IAB|Messenger|WhatsApp|TikTok|Line\//i.test(ua);
  // Un string y no un objeto: useSyncExternalStore compara por identidad y un
  // objeto nuevo en cada render dispara un bucle de actualizaciones.
  return `${android ? "android" : "otro"}:${embebido ? "embebido" : "normal"}`;
}

export function DescargarBotones() {
  // El servidor arranca en "android": el destino de esta página es un celular,
  // y así el intent:// ya viene escrito en el HTML. Si alguien toca el botón
  // antes de que hidrate — que es exactamente lo que pasa cuando el enlace se
  // abre desde una historia — igual sale el intent. Recién después el cliente
  // lo baja a enlace común si resulta que no era Android. Al revés (arrancar
  // en enlace común y subir a intent) el toque rápido cargaba la web de Play
  // adentro del navegador de Instagram, que es justo lo que no sirve.
  const estado = useSyncExternalStore(subscribe, entorno, () => "android:normal");
  const [copiado, setCopiado] = useState(false);

  const android = estado.startsWith("android");
  const embebido = estado.endsWith("embebido");

  const copiar = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(ESTA_PAGINA);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      // Sin permiso de portapapeles no queda nada que hacer desde acá: la
      // dirección está escrita arriba para copiarla a mano.
    }
  }, []);

  return (
    <>
      {embebido && (
        <div className="w-full rounded-2xl bg-primary-container text-on-primary-container px-5 py-4 text-left">
          <p className="text-label-lg font-bold mb-2">
            Abrí esta página en Chrome
          </p>
          <p className="text-body-sm mb-3">
            Estás dentro del navegador de Instagram y desde acá Google Play no
            deja instalar. Tocá los tres puntitos{" "}
            <MoreVertical className="inline size-4 -mt-0.5" /> arriba a la
            derecha y elegí <b>&laquo;Abrir en Chrome&raquo;</b>.
          </p>
          <button
            type="button"
            onClick={copiar}
            className="inline-flex items-center gap-2 bg-on-primary-container text-on-primary font-bold px-4 py-2.5 rounded-full text-label-lg"
          >
            {copiado ? (
              <Check className="size-4" />
            ) : (
              <Copy className="size-4" />
            )}
            {copiado ? "¡Copiado!" : "Copiar el enlace"}
          </button>
          <p className="text-label-md mt-2 opacity-80">
            También podés copiarlo y pegarlo en Chrome.
          </p>
        </div>
      )}

      <a
        href={android ? ANDROID_INTENT : PLAY_URL}
        className="w-full inline-flex items-center justify-center gap-3 bg-on-surface text-on-primary font-bold py-5 px-8 rounded-full text-body-lg shadow-card"
      >
        <PlayLogo className="size-6 shrink-0" />
        Descargar para Android
      </a>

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
