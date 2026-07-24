import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import * as z from "zod";

// Lee fotos de la carta de un comercio y devuelve su menú estructurado
// (categorías → productos con precio). NO guarda nada: el comercio revisa y
// corrige en pantalla antes de importar. Un precio mal leído es plata real,
// así que el paso de revisión humana no es opcional.

// Sonnet 5: primer Sonnet con visión en alta resolución (2576px), que es lo
// que hace falta para leer precios chicos en una foto de papel.
const MODEL = "claude-sonnet-5";

// Tope de imágenes por escaneo — acota el costo y el tiempo de respuesta.
export const MAX_SCAN_IMAGES = 5;

const ScannedProduct = z.object({
  name: z.string(),
  description: z.string().nullable(),
  // Precio en pesos argentinos, sin separadores. "$12.500" → 12500.
  price: z.number(),
});

const ScannedCategory = z.object({
  name: z.string(),
  products: z.array(ScannedProduct),
});

const MenuScanResult = z.object({
  categories: z.array(ScannedCategory),
});

export type ScannedMenu = z.infer<typeof MenuScanResult>;
export type ScannedMenuProduct = z.infer<typeof ScannedProduct>;

const SYSTEM_PROMPT = `Sos un asistente que transcribe cartas de comercios gastronómicos argentinos a datos estructurados. Tu trabajo es TRANSCRIBIR lo que ves, no inventar ni completar.

REGLAS DE PRECIOS (lo más importante):
- Los precios están en pesos argentinos. En Argentina el punto separa los MILES y la coma los decimales.
- "$12.500" son doce mil quinientos → 12500. "$1.500" son mil quinientos → 1500.
- "12.500,50" → 12500.5 (raro en cartas, pero puede pasar).
- Un precio escrito "8500" o "8.500" es el mismo número: 8500.
- Si un precio está tachado (precio viejo) usá el precio nuevo, no el tachado.
- Si NO podés leer el precio de un producto con seguridad, igual incluí el producto y poné price 0. Es preferible que el comercio lo complete a que se pierda el producto.

REGLAS DE PRODUCTOS:
- Transcribí SOLO lo que aparece en la imagen. No agregues productos típicos del rubro que no estén en la carta.
- Respetá los nombres tal como están escritos (corregí solo errores obvios de tipeo o mayúsculas gritadas).
- La descripción es la lista de ingredientes o detalle que acompaña al producto. Si el producto no tiene descripción, poné null. No inventes descripciones.
- Si un producto tiene variantes de tamaño con distinto precio (ej: "Pizza muzzarella - Chica $8000 / Grande $12000"), creá un producto separado por cada variante, con el tamaño en el nombre: "Pizza muzzarella (Chica)" y "Pizza muzzarella (Grande)".
- Ignorá todo lo que no sea un producto vendible: teléfonos, direcciones, redes sociales, horarios, medios de pago, "Gracias por su compra", logos y decoración.

REGLAS DE CATEGORÍAS:
- Usá los títulos de sección de la carta como categorías (ej: "Pizzas", "Empanadas", "Bebidas", "Postres").
- Si la carta no tiene secciones, agrupá los productos vos de forma razonable.
- Si hay varias fotos, son partes de la MISMA carta: unificá las categorías que se repitan en vez de duplicarlas.`;

export type MenuScanImage = {
  /** base64 sin el prefijo data: */
  data: string;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
};

export type MenuScanOutcome =
  | { ok: true; menu: ScannedMenu }
  | { ok: false; error: string };

export async function scanMenuImages(
  images: MenuScanImage[],
): Promise<MenuScanOutcome> {
  if (!process.env.ANTHROPIC_API_KEY) {
    return {
      ok: false,
      error: "La lectura automática de cartas no está configurada.",
    };
  }
  if (images.length === 0) return { ok: false, error: "No subiste ninguna foto." };
  if (images.length > MAX_SCAN_IMAGES) {
    return { ok: false, error: `Máximo ${MAX_SCAN_IMAGES} fotos por vez.` };
  }

  const client = new Anthropic();

  try {
    const response = await client.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: [
            ...images.map((img) => ({
              type: "image" as const,
              source: {
                type: "base64" as const,
                media_type: img.mediaType,
                data: img.data,
              },
            })),
            {
              type: "text" as const,
              text:
                images.length === 1
                  ? "Transcribí esta carta a productos con sus precios."
                  : `Estas ${images.length} fotos son partes de la misma carta. Transcribila completa a productos con sus precios, sin duplicar categorías.`,
            },
          ],
        },
      ],
      output_config: { format: zodOutputFormat(MenuScanResult) },
    });

    const parsed = response.parsed_output;
    if (!parsed) {
      return {
        ok: false,
        error: "No pudimos leer la carta. Probá con una foto más nítida.",
      };
    }
    return { ok: true, menu: sanitize(parsed) };
  } catch (err) {
    console.error("[menu-scan] Error llamando a Claude:", err);
    if (err instanceof Anthropic.RateLimitError) {
      return { ok: false, error: "El lector está saturado. Probá en un minuto." };
    }
    if (err instanceof Anthropic.AuthenticationError) {
      return { ok: false, error: "La lectura automática no está bien configurada." };
    }
    if (err instanceof Anthropic.APIError && err.status === 400) {
      return {
        ok: false,
        error: "No pudimos procesar esas imágenes. Probá con fotos más chicas.",
      };
    }
    return {
      ok: false,
      error: "No pudimos leer la carta. Intentá de nuevo en un momento.",
    };
  }
}

// Limpieza defensiva de lo que devuelve el modelo: precios negativos o
// absurdos a 0 (el comercio los completa a mano), nombres vacíos afuera,
// y tope de items para que un escaneo raro no genere cientos de filas.
const MAX_PRICE = 10_000_000;
const MAX_PRODUCTS = 300;

function sanitize(menu: ScannedMenu): ScannedMenu {
  let total = 0;
  const categories = menu.categories
    .map((cat) => {
      const products = cat.products
        .filter((p) => p.name?.trim())
        .map((p) => ({
          name: p.name.trim().slice(0, 120),
          description: p.description?.trim()
            ? p.description.trim().slice(0, 500)
            : null,
          price:
            Number.isFinite(p.price) && p.price > 0 && p.price <= MAX_PRICE
              ? Math.round(p.price * 100) / 100
              : 0,
        }))
        .filter(() => total++ < MAX_PRODUCTS);
      return { name: cat.name?.trim().slice(0, 80) || "Sin categoría", products };
    })
    .filter((cat) => cat.products.length > 0);
  return { categories };
}
