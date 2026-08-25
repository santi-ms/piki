"use client";

import { useRef, useState, useTransition } from "react";
import { useModal } from "@/lib/use-modal";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  AlertCircle,
  Camera,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "@/components/icons";
import { formatARS } from "@/lib/utils";
import { isImageFile, toJpegIfHeic } from "@/lib/image-file";
import {
  scanMenuAction,
  importScannedMenuAction,
  deshacerImportacionAction,
} from "./scan-actions";

const MAX_IMAGES = 5;

// Para leer texto de una foto conviene MÁS resolución que para una foto de
// producto (1280px): los precios chicos se vuelven ilegibles. Pero el payload
// del server action está acotado (1MB por defecto, y Vercel corta en 4.5MB),
// así que bajamos calidad/tamaño hasta entrar en el presupuesto en vez de
// mandar lo que salga y que falle con fotos de celular modernas.
const TARGET_BASE64_BYTES = 550 * 1024;
const ATTEMPTS: { dim: number; quality: number }[] = [
  { dim: 2000, quality: 0.85 },
  { dim: 2000, quality: 0.72 },
  { dim: 1700, quality: 0.7 },
  { dim: 1400, quality: 0.65 },
  { dim: 1100, quality: 0.6 },
];

function encode(bitmap: ImageBitmap, dim: number, quality: number): string {
  const scale = Math.min(1, dim / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas no disponible");
  // Fondo blanco: si la foto viene con transparencia, el JPEG la pinta de
  // negro y el texto se pierde.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality).split(",")[1];
}

async function compressForScan(
  file: File,
): Promise<{ data: string; mediaType: string }> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    let last = "";
    for (const { dim, quality } of ATTEMPTS) {
      last = encode(bitmap, dim, quality);
      if (last.length <= TARGET_BASE64_BYTES) break;
    }
    return { data: last, mediaType: "image/jpeg" };
  } finally {
    bitmap.close?.();
  }
}

// Precio tolerante al formato argentino: punto = miles, coma = decimal.
function parsePrice(raw: string): number {
  const cleaned = raw.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

type ReviewProduct = {
  key: string;
  name: string;
  description: string;
  price: string;
  include: boolean;
};
type ReviewCategory = { key: string; name: string; products: ReviewProduct[] };

export function MenuScanModal({
  slug,
  open,
  onClose,
}: {
  slug: string;
  open: boolean;
  onClose: () => void;
}) {
  if (!open) return null;
  return <ScanContent slug={slug} onClose={onClose} />;
}

function ScanContent({ slug, onClose }: { slug: string; onClose: () => void }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  // Convertir un HEIC grande tarda un momento perceptible: sin este estado, el
  // comercio toca "elegir fotos", vuelve, y no ve nada durante un par de
  // segundos.
  const [converting, setConverting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<ReviewCategory[] | null>(null);

  // Tocar al costado cerraba el modal y tiraba la carta entera ya escaneada,
  // con los precios corregidos a mano. Es el trabajo más largo de todo el
  // onboarding de un comercio y se perdía con un toque al borde de la pantalla.
  const hayTrabajo = files.length > 0 || review !== null || scanning;
  // Sólo se ignora el toque en el fondo, que es el accidental. Escape, la X y
  // Cancelar son acciones deliberadas y cierran siempre.
  const cerrarDesdeElFondo = () => {
    if (hayTrabajo) return;
    onClose();
  };
  const panelRef = useModal(onClose);
  const [importing, startImport] = useTransition();

  const addFiles = async (picked: FileList | null) => {
    if (!picked) return;
    setError(null);

    const chosen = Array.from(picked);
    // isImageFile y no f.type: las fotos HEIC de iPhone llegan muchas veces con
    // el type vacío. Este filtro las descartaba EN SILENCIO — el comercio
    // elegía seis fotos de su carta, tocaba aceptar, y no pasaba nada.
    const imgs = chosen.filter(isImageFile);

    if (imgs.length === 0) {
      setError(
        chosen.length > 0
          ? "Esos archivos no son fotos. Elegí imágenes de tu carta."
          : null,
      );
      return;
    }

    setConverting(true);
    try {
      // Las HEIC pasan a JPEG antes de seguir: el resto del camino (la
      // compresión y el escaneo) no las entiende.
      const ready = await Promise.all(imgs.map(toJpegIfHeic));
      const next = [...files, ...ready].slice(0, MAX_IMAGES);
      setFiles(next);
      setPreviews(next.map((f) => URL.createObjectURL(f)));
      if (imgs.length < chosen.length) {
        setError("Algunos archivos no eran fotos y quedaron afuera.");
      }
    } catch (err) {
      console.error("[menu-scan] no se pudieron preparar las fotos", err);
      setError("No pudimos leer esas fotos. Probá sacarlas de nuevo o elegir otras.");
    } finally {
      setConverting(false);
    }
  };

  const removeFile = (i: number) => {
    const next = files.filter((_, idx) => idx !== i);
    setFiles(next);
    setPreviews(next.map((f) => URL.createObjectURL(f)));
  };

  const scan = async () => {
    if (files.length === 0) return;
    setError(null);
    setScanning(true);
    try {
      const images = await Promise.all(files.map(compressForScan));
      const result = await scanMenuAction(slug, images);
      if ("error" in result) {
        setError(result.error);
        return;
      }
      setReview(
        result.menu.categories.map((cat, ci) => ({
          key: `c${ci}`,
          name: cat.name,
          products: cat.products.map((p, pi) => ({
            key: `c${ci}p${pi}`,
            name: p.name,
            description: p.description ?? "",
            // price 0 = la IA no pudo leerlo; queda vacío para que salte a la vista.
            price: p.price > 0 ? String(p.price) : "",
            include: true,
          })),
        })),
      );
    } catch (err) {
      console.error("[menu-scan] fallo en el cliente", err);
      setError("No pudimos procesar las fotos. Probá de nuevo.");
    } finally {
      setScanning(false);
    }
  };

  const patch = (catKey: string, prodKey: string, patch: Partial<ReviewProduct>) => {
    setReview((prev) =>
      prev?.map((c) =>
        c.key !== catKey
          ? c
          : {
              ...c,
              products: c.products.map((p) =>
                p.key === prodKey ? { ...p, ...patch } : p,
              ),
            },
      ) ?? null,
    );
  };

  const selected =
    review?.flatMap((c) => c.products.filter((p) => p.include)) ?? [];
  const missingPrice = selected.filter((p) => parsePrice(p.price) <= 0).length;

  const doImport = () => {
    if (!review) return;
    if (missingPrice > 0) {
      setError(
        `Faltan ${missingPrice} precio${missingPrice > 1 ? "s" : ""}. Completalos o destildá esos productos.`,
      );
      return;
    }
    setError(null);
    startImport(async () => {
      const payload = {
        categories: review
          .map((c) => ({
            name: c.name.trim(),
            products: c.products
              .filter((p) => p.include && p.name.trim())
              .map((p) => ({
                name: p.name.trim(),
                description: p.description.trim() || null,
                price: parsePrice(p.price),
              })),
          }))
          .filter((c) => c.products.length > 0),
      };
      const r = await importScannedMenuAction(slug, payload);
      if ("error" in r) {
        setError(r.error);
        return;
      }
      // Con "Deshacer" a mano: escanear la carta dos veces —que pasa, porque
      // la primera vez el comercio no está seguro de que haya salido— dejaba
      // todo duplicado y sin más salida que borrar producto por producto.
      const ids = r.ids;
      toast.success(`Se cargaron ${r.created} productos.`, {
        duration: 12000,
        action:
          ids.length > 0
            ? {
                label: "Deshacer",
                onClick: () => {
                  void (async () => {
                    const d = await deshacerImportacionAction(slug, ids);
                    if ("error" in d) {
                      toast.error(d.error);
                      return;
                    }
                    toast.success(`Se deshizo: ${d.borrados} productos borrados.`);
                    router.refresh();
                  })();
                },
              }
            : undefined,
      });
      router.refresh();
      onClose();
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-0 sm:p-4"
      onClick={cerrarDesdeElFondo}
      role="dialog"
      aria-modal="true"
      aria-label="Cargar carta desde foto"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="bg-surface-container-lowest w-full max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-floating flex flex-col max-h-[92vh] sm:max-h-[88vh] animate-slide-up outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-outline-variant/40">
          <div className="min-w-0">
            <h2 className="text-headline-md font-black text-on-surface leading-tight flex items-center gap-2">
              <Sparkles className="size-5 text-primary shrink-0" />
              Cargar desde una foto
            </h2>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              {review
                ? "Revisá los precios antes de guardar."
                : "Sacale una foto a tu carta y armamos el menú por vos."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="shrink-0 size-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant"
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {error && (
            <p className="text-body-sm text-on-error-container bg-error-container rounded-xl px-3 py-2 mb-3 flex items-start gap-2">
              <AlertCircle className="size-4 shrink-0 mt-0.5" />
              {error}
            </p>
          )}

          {!review ? (
            /* ── Paso 1: subir fotos ── */
            <>
              <input
                ref={inputRef}
                type="file"
                // .heic/.heif explícitos además de image/*: algunos selectores
                // no reconocen esos archivos como image/* y los muestran en
                // gris, así que el comercio ni siquiera puede elegirlos.
                accept="image/*,.heic,.heif"
                multiple
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />

              {previews.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mb-4">
                  {previews.map((src, i) => (
                    <div
                      key={src}
                      className="relative aspect-[3/4] rounded-xl overflow-hidden bg-surface-container-high"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={src}
                        alt={`Foto ${i + 1}`}
                        className="size-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removeFile(i)}
                        aria-label={`Quitar foto ${i + 1}`}
                        className="absolute top-1 right-1 size-7 rounded-full bg-black/60 text-white flex items-center justify-center"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {files.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  disabled={scanning || converting}
                  className="w-full rounded-2xl border-2 border-dashed border-outline-variant/60 hover:border-primary bg-surface-container-low py-8 flex flex-col items-center justify-center gap-2 text-on-surface-variant disabled:opacity-60"
                >
                  {converting ? (
                    <>
                      <Loader2 className="size-7 text-primary animate-spin" />
                      <span className="text-body-md font-semibold text-on-surface">
                        Preparando las fotos…
                      </span>
                    </>
                  ) : (
                    <>
                      <Camera className="size-7 text-primary" />
                      <span className="text-body-md font-semibold text-on-surface">
                        {files.length === 0 ? "Elegir fotos de la carta" : "Agregar otra foto"}
                      </span>
                      <span className="text-label-md">
                        Hasta {MAX_IMAGES} fotos · desde el celular o la galería
                      </span>
                    </>
                  )}
                </button>
              )}

              <div className="mt-4 bg-surface-container-low rounded-xl p-3">
                <p className="text-label-md font-bold text-on-surface mb-1">
                  Para que salga bien:
                </p>
                <ul className="text-body-sm text-on-surface-variant space-y-0.5 list-disc pl-4">
                  <li>Que se lean los precios con buena luz y sin sombras.</li>
                  <li>Sacá la foto de frente, no de costado.</li>
                  <li>Si la carta es larga, dividila en varias fotos.</li>
                </ul>
              </div>
            </>
          ) : (
            /* ── Paso 2: revisión ── */
            <div className="space-y-5">
              <p className="text-body-sm text-on-surface-variant bg-primary/5 border border-primary/20 rounded-xl px-3 py-2">
                Encontramos <b>{selected.length}</b> producto
                {selected.length === 1 ? "" : "s"}. <b>Revisá los precios</b> —
                si alguno quedó mal, corregilo acá antes de guardar.
              </p>

              {review.map((cat) => (
                <div key={cat.key}>
                  <input
                    value={cat.name}
                    onChange={(e) =>
                      setReview(
                        (prev) =>
                          prev?.map((c) =>
                            c.key === cat.key ? { ...c, name: e.target.value } : c,
                          ) ?? null,
                      )
                    }
                    aria-label="Nombre de la categoría"
                    className="text-headline-md font-bold bg-transparent border-b border-transparent hover:border-outline-variant focus:border-primary focus:outline-none mb-2 w-full"
                  />
                  <ul className="space-y-2">
                    {cat.products.map((p) => {
                      const price = parsePrice(p.price);
                      const noPrice = p.include && price <= 0;
                      return (
                        <li
                          key={p.key}
                          className={`rounded-xl border p-2.5 ${
                            noPrice
                              ? "border-error/50 bg-error-container/30"
                              : "border-outline-variant/50 bg-surface-container-low"
                          } ${p.include ? "" : "opacity-50"}`}
                        >
                          <div className="flex items-start gap-2">
                            <input
                              type="checkbox"
                              checked={p.include}
                              onChange={(e) =>
                                patch(cat.key, p.key, { include: e.target.checked })
                              }
                              aria-label={`Incluir ${p.name}`}
                              className="mt-1.5 size-4 accent-[var(--color-primary,#E85D2D)] shrink-0"
                            />
                            <div className="flex-1 min-w-0 space-y-1.5">
                              <input
                                value={p.name}
                                onChange={(e) =>
                                  patch(cat.key, p.key, { name: e.target.value })
                                }
                                aria-label="Nombre del producto"
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-2 py-1.5 text-body-md font-semibold"
                              />
                              <input
                                value={p.description}
                                onChange={(e) =>
                                  patch(cat.key, p.key, {
                                    description: e.target.value,
                                  })
                                }
                                placeholder="Descripción (opcional)"
                                aria-label="Descripción"
                                className="w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-2 py-1.5 text-body-sm text-on-surface-variant"
                              />
                            </div>
                            <div className="w-28 shrink-0">
                              <input
                                value={p.price}
                                inputMode="numeric"
                                onChange={(e) =>
                                  patch(cat.key, p.key, {
                                    price: e.target.value.replace(/[^\d.,]/g, ""),
                                  })
                                }
                                placeholder="Precio"
                                aria-label={`Precio de ${p.name}`}
                                className={`w-full bg-surface-container-lowest border rounded-lg px-2 py-1.5 text-body-md font-bold text-right focus:outline-none focus:border-primary ${
                                  noPrice
                                    ? "border-error focus:border-error"
                                    : "border-outline-variant/60 focus:border-primary"
                                }`}
                              />
                              <p className="text-label-md text-on-surface-variant text-right mt-0.5 h-4">
                                {price > 0 ? formatARS(price) : noPrice ? "Falta" : ""}
                              </p>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+16px)] border-t border-outline-variant/40 flex items-center gap-3">
          {!review ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-3 rounded-full text-body-md font-semibold text-on-surface-variant"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={scan}
                disabled={files.length === 0 || scanning}
                className="flex-1 flex items-center justify-center gap-2 bg-primary text-on-primary rounded-full py-3.5 font-bold text-body-md shadow-floating disabled:opacity-50"
              >
                {scanning ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Leyendo la carta…
                  </>
                ) : (
                  <>
                    <Sparkles className="size-4" />
                    Leer carta
                  </>
                )}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setReview(null);
                  setError(null);
                }}
                disabled={importing}
                className="px-4 py-3 rounded-full text-body-md font-semibold text-on-surface-variant disabled:opacity-50"
              >
                Volver
              </button>
              <button
                type="button"
                onClick={doImport}
                disabled={importing || selected.length === 0}
                className="flex-1 flex items-center justify-center gap-2 bg-primary text-on-primary rounded-full py-3.5 font-bold text-body-md shadow-floating disabled:opacity-50"
              >
                {importing ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Guardando…
                  </>
                ) : (
                  `Guardar ${selected.length} producto${selected.length === 1 ? "" : "s"}`
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
