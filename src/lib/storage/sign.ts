import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";

// El bucket `documents` es privado pero almacenamos en DB la "public URL"
// que generó el cliente al subir (formato:
// https://<proj>.supabase.co/storage/v1/object/public/documents/<path>).
// Esa URL ya no resuelve. Esta helper toma una URL de ese formato y
// devuelve una signed URL del mismo path.

// Firmamos por 2 horas pero reusamos cada firma sólo 100 minutos, así la URL
// que entregamos siempre tiene al menos 20 minutos de vida por delante — el
// admin puede dejar la pestaña abierta un rato antes de abrir el documento.
const SIGNED_TTL_SECONDS = 60 * 120;
const REUSE_MS = 100 * 60 * 1000;

// Por qué se cachea: el token va en el query string, así que una firma nueva
// es, para el navegador y para el CDN de Supabase, una URL distinta. Firmando
// de nuevo en cada render, ninguna descarga previa se podía reutilizar y cada
// carga del panel volvía a bajar los documentos desde el origen. Reusando la
// misma URL dentro de su ventana, la segunda visita la sirve el caché.
const signedCache = new Map<string, { url: string; until: number }>();

// Tope defensivo: el proceso serverless se reusa entre requests y el mapa no
// tiene quién lo limpie. Con ~150 documentos en total esto no se toca nunca,
// pero evita que crezca sin límite si algún día son muchos más.
const MAX_ENTRIES = 500;

function remember(path: string, url: string) {
  if (signedCache.size >= MAX_ENTRIES) {
    const now = Date.now();
    for (const [k, v] of signedCache) {
      if (v.until <= now) signedCache.delete(k);
    }
    if (signedCache.size >= MAX_ENTRIES) signedCache.clear();
  }
  signedCache.set(path, { url, until: Date.now() + REUSE_MS });
}

function extractDocumentPath(url: string): string | null {
  // Coincide tanto con /public/documents/... como /documents/... (signed
  // ya tiene token y otro formato — esos los devolvemos como están).
  const m = url.match(/\/storage\/v1\/object\/(?:public\/)?documents\/(.+)$/);
  if (!m) return null;
  // Si hay un ?token=... en una URL ya firmada, no la procesamos.
  return m[1].split("?")[0];
}

export async function signDocumentUrl(
  rawUrl: string | null | undefined,
): Promise<string | null> {
  if (!rawUrl) return null;
  // Valores que no son URLs (p.ej. el sentinela "pendiente-subir-dni" que se
  // guarda cuando el comercio todavía no subió el documento) → sin doc. Sin
  // esto se devolvían tal cual y terminaban como <img src="pendiente-subir-dni">
  // roto en el panel.
  if (!/^https?:\/\//i.test(rawUrl)) return null;
  const path = extractDocumentPath(rawUrl);
  if (!path) return rawUrl; // URL http que no es del bucket documents — passthrough

  const hit = signedCache.get(path);
  if (hit && hit.until > Date.now()) return hit.url;

  // Cliente service-role en vez del cliente con cookies: firmar no depende de
  // quién mira (las dos páginas que llaman a esto ya están detrás del guard de
  // admin en admin-piki/layout.tsx), y así la firma cacheada es la misma para
  // cualquier request, que es lo que hace que el caché sirva de algo.
  const supabase = getAdminClient();
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(path, SIGNED_TTL_SECONDS);
  if (error || !data) {
    // Un 404 (objeto inexistente) es esperado: el documento no se subió o se
    // borró. No es un error real — el caller maneja el null mostrando "sin
    // subir". Solo logueamos errores inesperados (permisos, red, etc.) para no
    // ensuciar los logs con ruido benigno.
    const status = (error as { statusCode?: string } | null)?.statusCode;
    const notFound = status === "404" || /not.?found/i.test(error?.message ?? "");
    if (error && !notFound) {
      console.error("signDocumentUrl failed", error);
    }
    return null;
  }
  remember(path, data.signedUrl);
  return data.signedUrl;
}

export async function signDocumentUrls(
  urls: (string | null | undefined)[],
): Promise<(string | null)[]> {
  return Promise.all(urls.map(signDocumentUrl));
}
