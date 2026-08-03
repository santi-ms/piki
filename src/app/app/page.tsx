import type { Metadata } from "next";
import Image from "next/image";
import { headers } from "next/headers";
import { DescargarBotones } from "./descargar-botones";
import { detectarEntorno } from "./plataforma";

/**
 * Destino corto para los links que se comparten por fuera de la web: el
 * sticker de una historia de Instagram, un mensaje de WhatsApp, un cartel.
 *
 * Existe porque el link de Play no se puede compartir directo. Instagram y
 * WhatsApp abren lo que tocás adentro de su propio navegador, y ahí la web de
 * Google Play no puede instalar nada — hay que salir a la Play Store de
 * verdad, y eso lo resuelve DescargarBotones. De paso avisa lo del Gmail
 * antes de que la persona se choque con el error, en vez de después.
 */
export const metadata: Metadata = {
  title: { absolute: "Descargá Piki — Delivery local en Oberá" },
  description:
    "Instalá la app de Piki y enterate al instante cuando tu pedido sale para tu casa.",
  openGraph: {
    title: "Descargá Piki",
    description: "La app de delivery local de Oberá, en tu celular.",
  },
};

export default async function DescargarAppPage() {
  // Leer la cabecera vuelve la página dinámica en vez de prerenderizada. Es el
  // precio de que el botón salga correcto desde el primer byte, y en una
  // página de este tamaño no se nota.
  const entorno = detectarEntorno((await headers()).get("user-agent"));

  return (
    <main className="min-h-dvh bg-background flex flex-col items-center justify-center text-center px-6 py-16 gap-5">
      <Image
        src="/icon-512.png"
        alt=""
        width={128}
        height={128}
        className="rounded-[28px] shadow-floating"
        priority
      />

      <h1 className="text-headline-xl font-black text-on-surface mt-2">
        Descargá Piki
      </h1>
      <p className="text-body-lg text-on-surface-variant max-w-sm">
        Pedí desde la app y enterate al toque cuando tu pedido sale para tu
        casa.
      </p>

      <div className="w-full max-w-sm flex flex-col items-center gap-4 mt-2">
        <DescargarBotones {...entorno} />
      </div>

      {/* Mientras la prueba sea cerrada, Play sólo muestra la app a los correos
          cargados como verificadores. Sin este aviso, el que entra con otra
          cuenta de Google ve "no se encontró la app" y no tiene forma de
          entender por qué. */}
      <div className="mt-6 max-w-sm rounded-2xl bg-surface-container-high px-5 py-4 text-left">
        <p className="text-label-lg font-bold text-on-surface mb-1">
          Estamos en beta
        </p>
        <p className="text-body-sm text-on-surface-variant">
          En el celular tenés que estar con el mismo Gmail que usás en Piki. Si
          te dice que no encuentra la app, escribinos por Instagram con tu Gmail
          y te habilitamos en el día.
        </p>
      </div>
    </main>
  );
}
