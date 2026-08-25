"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { isImageFile, toJpegIfHeic } from "@/lib/image-file";
import { Loader2, X } from "@/components/icons";

// Decodifica el archivo a algo dibujable en un canvas, probando en orden.
//
// Antes esto era un solo `createImageBitmap(file, { imageOrientation })` con
// un catch que devolvía el original. El problema: Safari no aceptó el segundo
// argumento hasta la 16.4 — tiraba TypeError, caía en el catch, y el archivo
// se subía SIN comprimir. Por eso en el bucket conviven 109 documentos .jpg
// de 1,5 MB promedio (los que subieron desde iPhone) con .webp de 136 KB.
async function decodeImage(
  file: File,
): Promise<ImageBitmap | HTMLImageElement | null> {
  try {
    return await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // Sigue con el próximo intento.
  }
  try {
    // Sin el bloque de opciones: pierde la corrección de orientación EXIF,
    // pero comprime, que es lo que importa.
    return await createImageBitmap(file);
  } catch {
    // Sigue con el próximo intento.
  }
  // Último recurso, soportado en cualquier navegador: decodificar con un
  // <img>. window.Image y no Image a secas — en este archivo `Image` es el
  // componente de next/image.
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

function encode(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((res) => canvas.toBlob(res, type, quality));
}

// Redimensiona y comprime en el cliente antes de subir. Ya no usamos el
// optimizador de Vercel (se agotaba su cuota y devolvía 402), así que las
// imágenes se sirven tal cual desde el CDN de Supabase — conviene que salgan
// livianas de acá. Exportamos a WebP (buena compresión + preserva la
// transparencia de los logos). Si el navegador no puede decodificarla o el
// resultado no pesa menos, subimos el original sin romper nada.
async function compressImage(
  file: File,
  maxDim: number,
  quality: number,
): Promise<File> {
  // GIF (posible animación) y SVG (vectorial) se dejan intactos.
  if (
    !file.type.startsWith("image/") ||
    file.type === "image/gif" ||
    file.type === "image/svg+xml"
  ) {
    return file;
  }
  const src = await decodeImage(file);
  if (!src) return file;
  try {
    const sw = (src as HTMLImageElement).naturalWidth || src.width;
    const sh = (src as HTMLImageElement).naturalHeight || src.height;
    if (!sw || !sh) return file;
    const scale = Math.min(1, maxDim / Math.max(sw, sh));
    const w = Math.max(1, Math.round(sw * scale));
    const h = Math.max(1, Math.round(sh * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(src, 0, 0, w, h);

    // Safari viejo no encodea WebP y, en vez de devolver null, devuelve un
    // PNG — que para una foto pesa MÁS que el original. Por eso miramos el
    // type del blob y no sólo si vino algo.
    let blob = await encode(canvas, "image/webp", quality);
    let ext = "webp";
    if (!blob || blob.type !== "image/webp") {
      const jpeg = await encode(canvas, "image/jpeg", quality);
      if (jpeg && jpeg.type === "image/jpeg") {
        blob = jpeg;
        ext = "jpg";
      }
    }
    // Si no logramos comprimir o el resultado no es más liviano, original.
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + "." + ext;
    return new File([blob], name, { type: blob.type });
  } finally {
    (src as ImageBitmap).close?.();
  }
}

// Reusable image uploader. Uploads to the given Supabase Storage bucket
// under `<folder>/<random-name>.<ext>`, returns the public URL, and stores
// it via `onChange`. Used in: product editor, business cover/logo, avatar.
export function ImageUploader({
  bucket,
  folder,
  value,
  onChange,
  label,
  aspect = "square",
  thumbWidth,
  className = "",
}: {
  bucket: "products" | "businesses" | "avatars" | "documents";
  folder: string;
  value: string | null;
  // El segundo argumento sólo llega cuando se pidió miniatura (ver thumbWidth).
  onChange: (url: string | null, thumbUrl?: string | null) => void;
  label: string;
  aspect?: "square" | "wide";
  // Si se pasa, además de la original sube una versión de este ancho y la
  // devuelve como segundo argumento de onChange. Se usa para las fotos de
  // producto: la lista del menú las muestra en 96px y bajaba la de 1280.
  thumbWidth?: number;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const onPick = () => inputRef.current?.click();

  const handleFile = async (file: File) => {
    // isImageFile y no file.type: las fotos HEIC de iPhone llegan muchas veces
    // con el type vacío, así que este guard las rechazaba con "Tiene que ser
    // una imagen" ANTES de llegar a toJpegIfHeic, que existe justamente para
    // convertirlas y que sí las reconoce por extensión. El conversor estaba
    // escrito y era inalcanzable.
    if (!isImageFile(file)) {
      toast.error("Tiene que ser una imagen.");
      return;
    }
    // El tope de entrada es alto a propósito: una foto de un iPhone moderno
    // pesa 8-12 MB tal como sale de la cámara, y el comercio no tiene forma de
    // achicarla desde el teléfono. Antes se rechazaba en 5 MB SIN intentar
    // comprimirla, o sea que se le decía "no" a la foto más normal del mundo
    // teniendo el compresor escrito tres líneas más abajo. El límite real es el
    // de después de comprimir.
    if (file.size > 30 * 1024 * 1024) {
      toast.error("Esa imagen es demasiado pesada. Sacale una foto más chica.");
      return;
    }
    setUploading(true);
    try {
      // Convierte HEIC/HEIF (iPhone) a JPEG automáticamente antes de subir.
      file = await toJpegIfHeic(file);
      // Redimensiona + comprime para no subir (ni servir) imágenes pesadas.
      // Los documentos van con más resolución que las fotos de producto: hay
      // que poder leer el número de DNI y la fecha de vencimiento. Aun así,
      // 1600px en WebP deja un DNI en un par de cientos de KB contra el megabyte
      // y medio que pesa la foto cruda del teléfono.
      const isDoc = bucket === "documents";
      file = await compressImage(file, isDoc ? 1600 : 1280, isDoc ? 0.82 : 0.8);
      // Recién acá tiene sentido el tope: si después de redimensionar a 1280px
      // y pasar por WebP todavía pesa 5 MB, algo raro pasa y no la subimos.
      if (file.size > 5 * 1024 * 1024) {
        toast.error("No pudimos achicar esa imagen. Probá con otra.");
        setUploading(false);
        return;
      }
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        // cacheControl de 1 año: cada imagen tiene un nombre único (UUID) y
        // nunca se sobrescribe, así que es seguro cachearla "para siempre".
        // Antes eran 3600s (1h) → el mismo cliente re-descargaba todas las
        // imágenes cada hora, disparando el egress de Supabase.
        .from(bucket)
        .upload(path, file, { cacheControl: "31536000", upsert: false });
      if (uploadErr) {
        toast.error(uploadErr.message);
        return;
      }
      const { data } = supabase.storage.from(bucket).getPublicUrl(path);

      // Miniatura. Si algo falla, seguimos con la original: la lista cae en
      // ella y se ve igual, sólo pesa más. No vale romper una subida por esto.
      let thumbUrl: string | null = null;
      if (thumbWidth) {
        try {
          const chica = await compressImage(file, thumbWidth, 0.78);
          if (chica.size < file.size) {
            const thumbPath = path.replace(/\.[^.]+$/, "") + `_${thumbWidth}.webp`;
            const { error: thumbErr } = await supabase.storage
              .from(bucket)
              .upload(thumbPath, chica, { cacheControl: "31536000", upsert: true });
            if (!thumbErr) {
              thumbUrl = supabase.storage.from(bucket).getPublicUrl(thumbPath)
                .data.publicUrl;
            }
          }
        } catch {
          // sin miniatura, se usa la original
        }
      }

      onChange(data.publicUrl, thumbUrl);
      toast.success("Imagen subida.");
    } finally {
      setUploading(false);
    }
  };

  const remove = () => {
    onChange(null, null);
  };

  const aspectCls = aspect === "wide" ? "aspect-video" : "aspect-square";

  return (
    <div className={className}>
      <span className="text-label-md text-on-surface-variant block mb-1">
        {label}
      </span>
      <input
        ref={inputRef}
        type="file"
        // .heic/.heif explícitos: algunos selectores no los reconocen como
        // image/* y los muestran en gris, imposibles de elegir.
        accept="image/*,.heic,.heif"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = "";
        }}
      />
      {value ? (
        <div
          className={`relative ${aspectCls} w-full rounded-xl overflow-hidden bg-surface-container-high`}
        >
          <Image
            src={value}
            alt={label}
            fill
            sizes="320px"
            className="object-cover"
          />
          <div className="absolute inset-0 flex items-end justify-end gap-2 p-2 bg-gradient-to-t from-black/40 to-transparent">
            <button
              type="button"
              onClick={onPick}
              disabled={uploading}
              className="bg-surface-container-lowest text-on-surface font-semibold text-label-md px-3 py-1.5 rounded-full disabled:opacity-60"
            >
              {uploading ? "Subiendo…" : "Cambiar"}
            </button>
            <button
              type="button"
              onClick={remove}
              disabled={uploading}
              aria-label="Quitar imagen"
              className="bg-surface-container-lowest text-error size-8 rounded-full flex items-center justify-center"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={onPick}
          disabled={uploading}
          className={`${aspectCls} w-full rounded-xl border-2 border-dashed border-outline-variant/60 hover:border-primary bg-surface-container-low flex flex-col items-center justify-center gap-2 text-on-surface-variant text-body-sm disabled:opacity-60`}
        >
          {uploading ? (
            <Loader2 className="size-6 animate-spin" />
          ) : (
            <>
              <span className="text-2xl">📷</span>
              <span>Tocá para subir</span>
              <span className="text-label-md">JPG / PNG / WEBP · máx 5 MB</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
