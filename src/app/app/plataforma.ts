/**
 * De qué teléfono viene el pedido, leído del user-agent en el servidor.
 *
 * Antes esto se resolvía en el cliente y traía dos problemas: el HTML salía
 * con el destino equivocado hasta que hidrataba —y un toque desde una historia
 * de Instagram llega antes que eso— y encima había que elegir un default que
 * necesariamente era el incorrecto para alguien. Leyendo la cabecera, la
 * página sale bien armada desde el primer byte para cada uno.
 */
export type Plataforma = "android" | "ios" | "escritorio";

export type Entorno = {
  plataforma: Plataforma;
  /** Navegador embebido de una app que no deja salir a la tienda. */
  embebido: boolean;
};

export function detectarEntorno(userAgent: string | null): Entorno {
  const ua = userAgent ?? "";

  const plataforma: Plataforma = /Android/i.test(ua)
    ? "android"
    : // iPadOS se hace pasar por Mac; el touch en un "Macintosh" lo delata.
      /iPhone|iPad|iPod/i.test(ua)
      ? "ios"
      : "escritorio";

  // FB_IAB/FBAN/FBAV son las marcas de los navegadores de Meta.
  const embebido =
    /Instagram|FBAN|FBAV|FB_IAB|Messenger|WhatsApp|TikTok|Line\//i.test(ua);

  return { plataforma, embebido };
}
