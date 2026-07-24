"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Loader2, X } from "@/components/icons";

// Redimensiona y comprime en el cliente antes de subir. Ya no usamos el
// optimizador de Vercel (se agotaba su cuota y devolvía 402), así que las
// imágenes se sirven tal cual desde el CDN de Supabase — conviene que salgan
// livianas de acá. Exportamos a WebP (buena compresión + preserva la
// transparencia de los logos). Si el navegador no puede decodificarla o el
// resultado no pesa menos, subimos el original sin romper nada.
async function compressImage(file: File): Promise<File> {
  // GIF (posible animación) y SVG (vectorial) se dejan intactos.
  if (
    !file.type.startsWith("image/") ||
    file.type === "image/gif" ||
    file.type === "image/svg+xml"
  ) {
    return file;
  }
  const MAX_DIM = 1280;
  const QUALITY = 0.8;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, MAX_DIM / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob(res, "image/webp", QUALITY),
    );
    // Si no logramos comprimir o el resultado no es más liviano, original.
    if (!blob || blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
    return new File([blob], name, { type: "image/webp" });
  } finally {
    bitmap.close?.();
  }
}

async function toJpegIfHeic(file: File): Promise<File> {
  const isHeic =
    file.type === "image/heic" ||
    file.type === "image/heif" ||
    file.name.toLowerCase().endsWith(".heic") ||
    file.name.toLowerCase().endsWith(".heif");
  if (!isHeic) return file;
  // Importación dinámica para no bundlear heic2any en todos los demás casos.
  const heic2any = (await import("heic2any")).default;
  const blob = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 });
  const result = Array.isArray(blob) ? blob[0] : blob;
  return new File([result], file.name.replace(/\.heic$/i, ".jpg").replace(/\.heif$/i, ".jpg"), {
    type: "image/jpeg",
  });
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
  className = "",
}: {
  bucket: "products" | "businesses" | "avatars" | "documents";
  folder: string;
  value: string | null;
  onChange: (url: string | null) => void;
  label: string;
  aspect?: "square" | "wide";
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const onPick = () => inputRef.current?.click();

  const handleFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Tiene que ser una imagen.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("La imagen no puede pesar más de 5 MB.");
      return;
    }
    setUploading(true);
    try {
      // Convierte HEIC/HEIF (iPhone) a JPEG automáticamente antes de subir.
      file = await toJpegIfHeic(file);
      // Redimensiona + comprime para no subir (ni servir) imágenes pesadas.
      file = await compressImage(file);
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
      onChange(data.publicUrl);
      toast.success("Imagen subida.");
    } finally {
      setUploading(false);
    }
  };

  const remove = () => {
    onChange(null);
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
        accept="image/*"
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
