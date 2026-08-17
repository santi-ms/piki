"use client";

import { useEffect, useState, useTransition } from "react";
import { pedirUbicacion } from "@/lib/geolocate";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronLeft, Loader2, MapPin } from "@/components/icons";
import { ImageUploader } from "@/components/image-uploader";
import { createBusinessAction } from "./actions";
import { cityBounds, cityNominatimViewbox } from "@/lib/geo";

// Fallback histórico — se pisa con el centro de la ciudad elegida.
const OBERA_LAT = -27.4878;
const OBERA_LNG = -55.1199;

const LocationPicker = dynamic(
  () =>
    import("@/components/location-picker").then((m) => ({
      default: m.LocationPicker,
    })),
  { ssr: false },
);

type Category = { slug: string; name: string };
type City = { slug: string; name: string; center_lat: number; center_lng: number };

const STEPS = [
  { label: "Datos básicos" },
  { label: "Verificación" },
  { label: "Ubicación" },
];

export function NewBusinessForm({
  categories,
  cities,
  defaultCitySlug,
  userId,
  initialPhone,
  verificacionPrevia,
}: {
  categories: Category[];
  cities: City[];
  defaultCitySlug: string;
  userId: string;
  initialPhone?: string | null;
  // CUIT y DNI del alta anterior del mismo dueño. La verificación es de la
  // persona, no del local: al agregar una sucursal se reusa y el paso de
  // Verificación no se muestra.
  verificacionPrevia?: { cuit: string | null; dniUrl: string } | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);

  const [name, setName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  // Sin default alfabético/arbitrario: si no hay una ciudad activa real (el
  // owner nunca pasó por el home a elegirla, caso típico al entrar directo
  // a /sumate-comercio), el select arranca vacío y obliga a elegir. Las dos
  // ciudades suman comercios en paralelo — un fallback silencioso a
  // cualquiera de las dos deja comercios mal asignados sin que nadie lo note.
  const [citySlug, setCitySlug] = useState(
    cities.find((c) => c.slug === defaultCitySlug)?.slug ?? "",
  );
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [cuit, setCuit] = useState(verificacionPrevia?.cuit ?? "");
  const [dniUrl, setDniUrl] = useState<string | null>(
    verificacionPrevia?.dniUrl ?? null,
  );
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [description, setDescription] = useState("");

  const selectedCity = cities.find((c) => c.slug === citySlug);
  const cityLat = selectedCity?.center_lat ?? OBERA_LAT;
  const cityLng = selectedCity?.center_lng ?? OBERA_LNG;
  const cityLabel = selectedCity?.name ?? "Oberá";

  const [coords, setCoords] = useState({ lat: cityLat, lng: cityLng });
  const [coordsTouched, setCoordsTouched] = useState(false);
  const [coordsFromGeocode, setCoordsFromGeocode] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeMiss, setGeocodeMiss] = useState(false);
  const [locating, setLocating] = useState(false);

  // Al cambiar de ciudad (todavía no se tocó el mapa a mano), recentramos
  // el pin en el centro de la nueva ciudad.
  useEffect(() => {
    if (!coordsTouched) setCoords({ lat: cityLat, lng: cityLng });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [citySlug]);

  // Geocode street + number against Nominatim (bounded a la ciudad elegida)
  // so the pin moves with what the owner types. They can still drag the
  // marker to fine-tune the door of their local.
  useEffect(() => {
    const s = street.trim();
    if (s.length < 3) {
      if (coordsFromGeocode) {
        setCoords({ lat: cityLat, lng: cityLng });
        setCoordsFromGeocode(false);
        setGeocodeMiss(false);
      }
      return;
    }
    let cancelled = false;
    const t = setTimeout(async () => {
      if (cancelled) return;
      setGeocoding(true);
      setGeocodeMiss(false);
      const viewbox = cityNominatimViewbox(cityLat, cityLng);
      const tryQuery = async (q: string) => {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&viewbox=${viewbox}&bounded=1&q=${encodeURIComponent(q)}`,
          { headers: { "Accept-Language": "es-AR" } },
        );
        const data = (await res.json()) as Array<{
          lat: string;
          lon: string;
        }>;
        return data?.[0] ?? null;
      };
      try {
        const n = number.trim();
        const variants = [
          `${s}${n ? ` ${n}` : ""}, ${cityLabel}`,
          `Avenida ${s}${n ? ` ${n}` : ""}, ${cityLabel}`,
          `Calle ${s}${n ? ` ${n}` : ""}, ${cityLabel}`,
          `${s}, ${cityLabel}`,
        ];
        let hit: { lat: string; lon: string } | null = null;
        for (const v of variants) {
          hit = await tryQuery(v);
          if (hit) break;
        }
        if (cancelled) return;
        if (hit) {
          const lat = Number(hit.lat);
          const lng = Number(hit.lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setCoords({ lat, lng });
            setCoordsFromGeocode(true);
            setCoordsTouched(true);
            return;
          }
        }
        setGeocodeMiss(true);
      } catch {
        if (!cancelled) setGeocodeMiss(true);
      } finally {
        if (!cancelled) setGeocoding(false);
      }
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // coordsFromGeocode intentionally not a dep — we reset it when street is short.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [street, number, citySlug]);

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés marcar tu local arrastrando el pin.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
    setCoordsFromGeocode(false);
    setCoordsTouched(true);
  };

  const validateStep = (s: number): string | null => {
    if (s === 1) {
      if (!name.trim()) return "Completá el nombre del comercio.";
      if (!categorySlug) return "Elegí una categoría.";
      if (!citySlug) return "Elegí tu ciudad.";
      if (!phone.trim()) return "Ingresá el teléfono de contacto.";
    }
    if (s === 2) {
      const cuitDigits = cuit.replace(/\D/g, "");
      if (cuit.trim() && cuitDigits.length !== 10 && cuitDigits.length !== 11) {
        return "El CUIT/CUIL tiene que tener 10 u 11 dígitos.";
      }
      if (!dniUrl) return "Subí una foto del DNI del responsable.";
    }
    if (s === 3) {
      if (!street.trim()) return "Ingresá la calle del local.";
      if (!coordsTouched)
        return "Marcá la ubicación exacta de tu local en el mapa.";
      if (!acceptedTerms)
        return "Tenés que aceptar los términos y condiciones para continuar.";
    }
    return null;
  };

  // Con la verificación reusada del alta anterior, el paso 2 no existe: se
  // salta de Datos básicos a Ubicación en las dos direcciones. La numeración
  // interna sigue siendo 1/2/3 para no renumerar los bloques de render.
  const nextStep = () => {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => (s === 1 && verificacionPrevia ? 3 : s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const prevStep = () => {
    setError(null);
    setStep((s) => (s === 3 && verificacionPrevia ? 1 : s - 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const submit = () => {
    setError(null);
    if (!name.trim() || !phone.trim() || !categorySlug || !citySlug || !street.trim()) {
      setError("Completá nombre, teléfono, categoría, ciudad y dirección.");
      return;
    }
    const cuitDigits = cuit.replace(/\D/g, "");
    if (cuit.trim() && cuitDigits.length !== 10 && cuitDigits.length !== 11) {
      setError("El CUIT/CUIL tiene que tener 10 u 11 dígitos.");
      return;
    }
    if (!dniUrl) {
      setError("Subí una foto del DNI del responsable.");
      return;
    }
    if (!coordsTouched) {
      setError(
        "Marcá la ubicación exacta de tu local en el mapa para que los pedidos lleguen bien.",
      );
      return;
    }
    if (!acceptedTerms) {
      setError("Tenés que aceptar los términos y condiciones para continuar.");
      return;
    }
    startTransition(async () => {
      const r = await createBusinessAction({
        name: name.trim(),
        phone: phone.trim(),
        category_slug: categorySlug,
        street: street.trim(),
        number: number.trim() || undefined,
        neighborhood: neighborhood.trim() || undefined,
        description: description.trim() || undefined,
        lat: coords.lat,
        lng: coords.lng,
        cuit: cuitDigits || undefined,
        dni_responsable_url: dniUrl,
        city_slug: citySlug,
      });
      if (!r || "error" in r) {
        const msg =
          (r as { error: string } | null)?.error ?? "Algo salió mal. Intentá de nuevo.";
        setError(msg);
        toast.error(msg);
        return;
      }
      router.push(`/admin/${r.slug}`);
    });
  };

  // El indicador muestra los pasos que esta alta realmente recorre: sin
  // verificación son dos, y el paso interno 3 se dibuja como el segundo.
  const pasosVisibles = verificacionPrevia ? [STEPS[0], STEPS[2]] : STEPS;
  const pasoVisible = verificacionPrevia && step === 3 ? 2 : step;

  return (
    <div className="space-y-5">
      <StepIndicator current={pasoVisible} steps={pasosVisibles} />

      <div className="space-y-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        {/* Step 1: Datos básicos */}
        {step === 1 && (
          <>
            <Field label="Nombre del comercio" required>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                placeholder="Ej: Pizzería Don Carlos"
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              />
            </Field>

            <Field label="Categoría" required>
              <select
                value={categorySlug}
                onChange={(e) => setCategorySlug(e.target.value)}
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              >
                <option value="" disabled>
                  Elegí una…
                </option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Ciudad" required>
              <select
                value={citySlug}
                onChange={(e) => setCitySlug(e.target.value)}
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              >
                <option value="" disabled>
                  Elegí una…
                </option>
                {cities.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Teléfono de contacto" required>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+54 9 3755 ..."
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              />
              <span className="text-label-md text-on-surface-variant mt-1 inline-block">
                Lo ven los riders para coordinar el retiro.
              </span>
            </Field>
          </>
        )}

        {/* Step 2: Verificación de identidad */}
        {step === 2 && (
          <>
            <p className="text-body-sm text-on-surface-variant">
              Necesitamos verificar tu identidad para activar el comercio.
              Estos datos quedan seguros y solo los usa el equipo de Piki.
            </p>

            <Field label="CUIT / CUIL (opcional)">
              <input
                type="text"
                inputMode="numeric"
                value={cuit}
                onChange={(e) => setCuit(e.target.value)}
                placeholder="20-12345678-3"
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              />
              <div className="flex items-center justify-between mt-1">
                <span className="text-label-md text-on-surface-variant">
                  Si estás inscripto en AFIP, ingresalo. Si no, podés dejarlo vacío por ahora.
                </span>
                {(() => {
                  const digits = cuit.replace(/\D/g, "").length;
                  const valid = digits === 10 || digits === 11;
                  if (digits === 0) return null;
                  return (
                    <span
                      className={`text-label-md font-semibold shrink-0 ml-2 ${
                        valid ? "text-success" : "text-on-surface-variant"
                      }`}
                    >
                      {valid ? "✓" : `${digits} dígitos`}
                    </span>
                  );
                })()}
              </div>
            </Field>

            <div>
              <ImageUploader
                bucket="documents"
                folder={`${userId}/business-dni`}
                value={dniUrl}
                onChange={setDniUrl}
                label="DNI del responsable (frente) *"
                aspect="wide"
              />
              <span className="text-label-md text-on-surface-variant mt-1 inline-block">
                Foto nítida con todos los datos legibles, sin reflejos ni partes tapadas.
              </span>
            </div>
          </>
        )}

        {/* Step 3: Ubicación + Finalizar */}
        {step === 3 && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <Field label="Calle" required>
                  <input
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                    placeholder="Ej: Rivadavia"
                    className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
                  />
                </Field>
              </div>
              <div className="col-span-1">
                <Field label="Número">
                  <input
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    placeholder="456"
                    className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
                  />
                </Field>
              </div>
            </div>

            <Field label="Barrio">
              <input
                value={neighborhood}
                onChange={(e) => setNeighborhood(e.target.value)}
                placeholder="Ej: Centro"
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
              />
            </Field>

            <div className="space-y-2">
              <div className="bg-surface-container-low rounded-xl px-3 py-2">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-body-sm min-w-0">
                    <MapPin className="size-4 text-primary shrink-0" />
                    <span className="truncate">
                      {geocoding
                        ? "Buscando ubicación…"
                        : coordsFromGeocode
                          ? "Ubicación detectada — ajustá el pin a la puerta"
                          : geocodeMiss
                            ? "No encontramos esa dirección — arrastrá el pin"
                            : coordsTouched
                              ? "Ubicación lista"
                              : "Sin ubicación todavía"}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={locating}
                    className="shrink-0 text-label-md font-semibold text-primary disabled:opacity-50"
                  >
                    {locating ? "Localizando…" : "Usar mi ubicación"}
                  </button>
                </div>
                <p className="text-label-md text-on-surface-variant mt-1">
                  Es la ubicación desde donde sale cada pedido. Asegurate que el pin
                  esté en la puerta del local.
                </p>
              </div>
              <LocationPicker
                lat={coords.lat}
                lng={coords.lng}
                bounds={cityBounds(cityLat, cityLng)}
                onChange={(p) => {
                  setCoords(p);
                  setCoordsFromGeocode(false);
                  setCoordsTouched(true);
                  setGeocodeMiss(false);
                }}
              />
            </div>

            <Field label="Descripción (opcional)">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={300}
                placeholder="Contales a tus clientes qué ofrecés, tu especialidad, horarios habituales…"
                className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md resize-y"
              />
            </Field>

            {/* Decía "solo aceptamos Mercado Pago por ahora, próximamente
                habilitaremos efectivo". Quedó de la primera etapa: el efectivo
                funciona hace rato —accepts_cash arranca en true— y el comercio
                lo prende o apaga desde Configuración. */}
            <div className="bg-surface-container-low rounded-2xl px-4 py-3 text-body-sm text-on-surface-variant space-y-1">
              <p className="font-semibold text-on-surface">
                💳 Cómo cobrás
              </p>
              <p>
                Tus clientes pueden pagar por{" "}
                <strong className="text-on-surface">Mercado Pago</strong> o en{" "}
                <strong className="text-on-surface">efectivo</strong> al
                recibir el pedido. El efectivo lo prendés y apagás cuando
                quieras desde tu panel. Para cobrar online necesitás conectar
                tu cuenta de MP, una vez que te activemos.
              </p>
            </div>

            <label className="flex items-start gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-1 accent-primary"
              />
              <span>
                Acepto los{" "}
                <a
                  href="/legales/terminos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-semibold underline"
                >
                  Términos y Condiciones
                </a>{" "}
                y la{" "}
                <a
                  href="/legales/privacidad"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-semibold underline"
                >
                  Política de Privacidad
                </a>
                . Entiendo que la comisión es del{" "}
                <strong>10% congelado los primeros 3 meses</strong> desde la
                activación, descontada automáticamente de cada pedido.
              </span>
            </label>
          </>
        )}

        {error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {error}
          </p>
        ) : null}

        <div className={`flex gap-3 ${step > 1 ? "justify-between" : ""}`}>
          {step > 1 && (
            <button
              type="button"
              onClick={prevStep}
              className="flex items-center gap-1 text-body-md font-semibold text-on-surface-variant hover:text-on-surface transition-colors px-1 py-1"
            >
              <ChevronLeft className="size-4" />
              Volver
            </button>
          )}
          {step < STEPS.length ? (
            <button
              type="button"
              onClick={nextStep}
              className="flex-1 bg-primary text-on-primary font-bold py-3 rounded-full"
            >
              Siguiente
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="flex-1 bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Enviar para revisión
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function StepIndicator({
  current,
  steps,
}: {
  current: number;
  steps: { label: string }[];
}) {
  return (
    <div className="flex items-start px-1">
      {steps.map((s, i) => {
        const n = i + 1;
        const done = n < current;
        const active = n === current;
        return (
          <div key={n} className="flex items-start flex-1">
            <div className="flex flex-col items-center gap-1 shrink-0 w-16">
              <div
                className={`size-7 rounded-full flex items-center justify-center text-label-sm font-bold transition-all duration-300 ${
                  done
                    ? "bg-success-container text-on-success-container"
                    : active
                      ? "bg-primary text-on-primary"
                      : "bg-surface-container-high text-on-surface-variant"
                }`}
              >
                {done ? "✓" : n}
              </div>
              <span
                className={`text-label-sm text-center leading-tight ${
                  active
                    ? "text-primary font-semibold"
                    : done
                      ? "text-on-surface-variant"
                      : "text-on-surface-variant/50"
                }`}
              >
                {s.label}
              </span>
            </div>
            {n < steps.length && (
              <div
                className={`flex-1 h-0.5 mt-3.5 transition-colors duration-300 ${
                  done ? "bg-success" : "bg-outline-variant/40"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">
        {label}
        {required && <span className="text-error"> *</span>}
      </span>
      {children}
    </label>
  );
}
