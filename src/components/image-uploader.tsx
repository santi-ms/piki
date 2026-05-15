"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { Loader2, X } from "@/components/icons";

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
      const supabase = createClient();
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
      const path = `${folder}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadErr } = await supabase.storage
        .from(bucket)
        .upload(path, file, { cacheControl: "3600", upsert: false });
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
        accept="image/jpeg,image/png,image/webp"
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
