// Utilidades para aceptar fotos venidas del selector de archivos del celular.
//
// El problema que resuelven: iPhone entrega sus fotos en HEIC, y según el
// navegador y el origen (carrete, cámara, Archivos) el `type` del File llega
// VACÍO. Cualquier filtro que confíe sólo en `file.type` descarta esas fotos —
// en silencio si es un `filter`, con un error confuso si es un guard.
//
// Por eso el tipo se decide mirando el MIME y, si no dice nada, la extensión.

const IMAGE_EXTENSIONS = [
  ".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".heic", ".heif",
];

/** ¿Es una imagen? Tolera el `type` vacío de las fotos HEIC de iPhone. */
export function isImageFile(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  const name = file.name.toLowerCase();
  return IMAGE_EXTENSIONS.some((ext) => name.endsWith(ext));
}

/**
 * Convierte HEIC/HEIF a JPEG. Devuelve el archivo tal cual si no lo es.
 *
 * Detecta por MIME y por extensión, porque justamente el caso que importa es
 * el del `type` vacío. heic2any entra por importación dinámica para no
 * bundlearlo en las pantallas que no suben fotos.
 */
export async function toJpegIfHeic(file: File): Promise<File> {
  const name = file.name.toLowerCase();
  const isHeic =
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif");
  if (!isHeic) return file;

  const heic2any = (await import("heic2any")).default;
  const blob = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 });
  const result = Array.isArray(blob) ? blob[0] : blob;
  return new File(
    [result],
    file.name.replace(/\.heic$/i, ".jpg").replace(/\.heif$/i, ".jpg"),
    { type: "image/jpeg" },
  );
}
