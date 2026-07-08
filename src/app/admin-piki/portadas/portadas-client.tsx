"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ImageUploader } from "@/components/image-uploader";
import { updateBusinessImagesAction } from "./actions";

type Business = {
  id: string;
  slug: string;
  name: string;
  cover_url: string | null;
  logo_url: string | null;
  categoryName: string | null;
};

export function PortadasClient({ businesses }: { businesses: Business[] }) {
  const [q, setQ] = useState("");
  const filtered = q.trim()
    ? businesses.filter((b) =>
        b.name.toLowerCase().includes(q.trim().toLowerCase()),
      )
    : businesses;

  return (
    <div>
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar comercio…"
        className="w-full max-w-sm bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-full px-4 py-2 text-body-md mb-6"
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((b) => (
          <BusinessImageEditor key={b.id} business={b} />
        ))}
        {filtered.length === 0 && (
          <p className="text-body-md text-on-surface-variant col-span-2 py-8 text-center">
            No se encontró ningún comercio.
          </p>
        )}
      </div>
    </div>
  );
}

function BusinessImageEditor({ business }: { business: Business }) {
  const [coverUrl, setCoverUrl] = useState<string | null>(business.cover_url);
  const [logoUrl, setLogoUrl] = useState<string | null>(business.logo_url);
  const [pending, startTransition] = useTransition();

  const save = (cover: string | null, logo: string | null) => {
    startTransition(async () => {
      const r = await updateBusinessImagesAction(
        business.id,
        business.slug,
        cover,
        logo,
      );
      if (r && "error" in r) {
        toast.error(r.error);
      } else {
        toast.success("Guardado");
      }
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="flex items-start justify-between gap-2 mb-4">
        <div>
          <h2 className="text-body-md font-bold text-on-surface leading-tight">
            {business.name}
          </h2>
          {business.categoryName && (
            <p className="text-label-md text-on-surface-variant">
              {business.categoryName}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {pending && (
            <span className="text-label-md text-on-surface-variant">
              Guardando…
            </span>
          )}
          {!coverUrl && (
            <span className="text-label-md bg-error-container text-on-error-container px-2.5 py-1 rounded-full font-semibold">
              Sin portada
            </span>
          )}
        </div>
      </div>

      <ImageUploader
        bucket="businesses"
        folder={business.id}
        value={coverUrl}
        onChange={(url) => {
          setCoverUrl(url);
          save(url, logoUrl);
        }}
        label="Foto de portada"
        aspect="wide"
      />

      <div className="mt-4 max-w-[160px]">
        <ImageUploader
          bucket="businesses"
          folder={business.id}
          value={logoUrl}
          onChange={(url) => {
            setLogoUrl(url);
            save(coverUrl, url);
          }}
          label="Logo"
          aspect="square"
        />
      </div>
    </div>
  );
}
