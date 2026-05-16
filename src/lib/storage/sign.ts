import "server-only";
import { createClient } from "@/lib/supabase/server";

// El bucket `documents` es privado pero almacenamos en DB la "public URL"
// que generó el cliente al subir (formato:
// https://<proj>.supabase.co/storage/v1/object/public/documents/<path>).
// Esa URL ya no resuelve. Esta helper toma una URL de ese formato y
// devuelve una signed URL del mismo path, válida por 1 hora.

const SIGNED_TTL_SECONDS = 60 * 60;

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
  const path = extractDocumentPath(rawUrl);
  if (!path) return rawUrl; // no es del bucket documents — passthrough
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from("documents")
    .createSignedUrl(path, SIGNED_TTL_SECONDS);
  if (error || !data) {
    console.error("signDocumentUrl failed", error);
    return null;
  }
  return data.signedUrl;
}

export async function signDocumentUrls(
  urls: (string | null | undefined)[],
): Promise<(string | null)[]> {
  return Promise.all(urls.map(signDocumentUrl));
}
