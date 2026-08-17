"use client";

import { useState, useTransition, useEffect, useRef } from "react";
import { pedirUbicacion } from "@/lib/geolocate";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, MapPin } from "@/components/icons";
import { ImageUploader } from "@/components/image-uploader";
import { updateBusinessSettingsAction } from "./actions";
import { cityBounds, cityNominatimViewbox } from "@/lib/geo";

const LocationPicker = dynamic(
  () =>
    import("@/components/location-picker").then((m) => ({
      default: m.LocationPicker,
    })),
  { ssr: false },
);

// Fallback histórico — el ancla real es la ubicación ya guardada del
// comercio (business.lat/lng), que corresponde a su ciudad real.
const OBERA_LAT = -27.4878;
const OBERA_LNG = -55.1199;

type Business = {
  id: string;
  description: string;
  phone: string;
  street: string;
  number: string;
  neighborhood: string;
  lat: number | null;
  lng: number | null;
  min_order_amount: number | null;
  avg_prep_time_minutes: number | null;
  cover_url: string;
  accepts_scheduled: boolean;
  accepts_cash: boolean;
  delivery_radius_km: number | null;
  return_policy: string;
};

export function SettingsForm({
  slug,
  business,
}: {
  slug: string;
  business: Business;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [b, setB] = useState(business);
  // Ancla geográfica: la ubicación ya guardada del comercio (su ciudad
  // real), no un centro hardcodeado. Acota tanto el geocoding como el
  // mapa para que no se vaya a otra ciudad.
  const anchorLat = business.lat ?? OBERA_LAT;
  const anchorLng = business.lng ?? OBERA_LNG;
  const [coords, setCoords] = useState({ lat: anchorLat, lng: anchorLng });
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeMiss, setGeocodeMiss] = useState(false);
  // Solo geocodificar cuando el usuario edita la calle — nunca al montar,
  // porque el comercio ya tiene coordenadas guardadas que no deben pisarse.
  const streetDirtyRef = useRef(false);

  // Geocodifica automáticamente cuando cambian calle o número
  useEffect(() => {
    if (!streetDirtyRef.current) return;
    const s = b.street.trim();
    if (s.length < 3) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (cancelled) return;
      setGeocoding(true);
      setGeocodeMiss(false);
      const viewbox = cityNominatimViewbox(anchorLat, anchorLng);
      const tryQuery = async (q: string) => {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&viewbox=${viewbox}&bounded=1&q=${encodeURIComponent(q)}`,
          { headers: { "Accept-Language": "es-AR" } },
        );
        const data = (await res.json()) as Array<{ lat: string; lon: string }>;
        return data?.[0] ?? null;
      };
      try {
        const n = b.number.trim();
        const variants = [
          `${s}${n ? ` ${n}` : ""}`,
          `Avenida ${s}${n ? ` ${n}` : ""}`,
          `Calle ${s}${n ? ` ${n}` : ""}`,
          s,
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
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [b.street, b.number]);

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés marcar tu local arrastrando el pin.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const r = await updateBusinessSettingsAction(slug, business.id, {
        description: b.description,
        phone: b.phone,
        street: b.street,
        number: b.number,
        neighborhood: b.neighborhood,
        lat: coords.lat,
        lng: coords.lng,
        min_order_amount: b.min_order_amount,
        avg_prep_time_minutes: b.avg_prep_time_minutes,
        cover_url: b.cover_url,
        accepts_scheduled: b.accepts_scheduled,
        accepts_cash: b.accepts_cash,
        delivery_radius_km: b.delivery_radius_km,
        return_policy: b.return_policy,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success("Cambios guardados");
        router.refresh();
      }
    });
  };

  return (
    // En desktop el formulario se abre a dos columnas: identidad y foto a la
    // izquierda, ubicación y reglas del pedido a la derecha. En una columna de
    // celular estirada, el mapa solo empujaba media pantalla.
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="lg:grid lg:grid-cols-2 lg:gap-x-8">
      <div className="space-y-4">
      <Field label="Descripción">
        <textarea
          value={b.description}
          onChange={(e) => setB({ ...b, description: e.target.value })}
          rows={3}
          placeholder="Contales a tus clientes qué hacés."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
        />
      </Field>

      <Field label="Teléfono de contacto">
        <input
          type="tel"
          value={b.phone}
          onChange={(e) => setB({ ...b, phone: e.target.value })}
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </Field>

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Field label="Calle">
            <input
              value={b.street}
              onChange={(e) => {
                streetDirtyRef.current = true;
                setB({ ...b, street: e.target.value });
              }}
              className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
            />
          </Field>
        </div>
        <div className="col-span-1">
          <Field label="Número">
            <input
              value={b.number}
              onChange={(e) => {
                streetDirtyRef.current = true;
                setB({ ...b, number: e.target.value });
              }}
              className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
            />
          </Field>
        </div>
      </div>

      {geocoding && (
        <p className="text-label-md text-on-surface-variant">Buscando dirección…</p>
      )}
      {geocodeMiss && !geocoding && (
        <p className="text-label-md text-on-surface-variant">
          No encontramos la dirección — arrastrá el pin manualmente.
        </p>
      )}

      <Field label="Barrio">
        <input
          value={b.neighborhood}
          onChange={(e) => setB({ ...b, neighborhood: e.target.value })}
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </Field>

      <ImageUploader
        bucket="businesses"
        folder={business.id}
        value={b.cover_url || null}
        onChange={(url) => setB({ ...b, cover_url: url ?? "" })}
        label="Foto de portada"
        aspect="wide"
      />
      </div>{/* ── fin columna izquierda ── */}

      <div className="space-y-4 mt-4 lg:mt-0">
      <div className="space-y-2">
        <div className="bg-surface-container-low rounded-xl px-3 py-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-body-sm min-w-0">
              <MapPin className="size-4 text-primary shrink-0" />
              <span className="truncate">
                Arrastrá el pin a la puerta de tu local.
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
            Desde acá sale cada pedido. Si el pin está mal, la distancia y el
            costo de envío que ve el cliente quedan mal.
          </p>
        </div>
        <LocationPicker
          lat={coords.lat}
          lng={coords.lng}
          bounds={cityBounds(anchorLat, anchorLng)}
          onChange={(p) => setCoords(p)}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Mínimo del pedido (ARS)">
          <input
            type="number"
            inputMode="numeric"
            value={b.min_order_amount ?? ""}
            onChange={(e) =>
              setB({
                ...b,
                min_order_amount:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            placeholder="0"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </Field>
        <Field label="Tiempo de preparación (min)">
          <input
            type="number"
            inputMode="numeric"
            value={b.avg_prep_time_minutes ?? ""}
            onChange={(e) =>
              setB({
                ...b,
                avg_prep_time_minutes:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            placeholder="30"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </Field>
      </div>

      <Field label="Radio máximo de entrega (km, opcional)">
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={b.delivery_radius_km ?? ""}
          onChange={(e) =>
            setB({
              ...b,
              delivery_radius_km:
                e.target.value === "" ? null : Number(e.target.value),
            })
          }
          placeholder="Sin límite (usa la zona de Piki)"
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
        <span className="text-label-md text-on-surface-variant mt-1 inline-block">
          Dejá vacío para entregar en toda la zona de Piki. Si seteás un valor,
          tus pedidos van a llegar como máximo a esa distancia desde tu local.
        </span>
      </Field>

      <Field label="Política de cambios y devoluciones (opcional)">
        <textarea
          value={b.return_policy}
          onChange={(e) => setB({ ...b, return_policy: e.target.value })}
          rows={3}
          maxLength={400}
          placeholder="Ej: Aceptamos cambios por talle dentro de 7 días. Coordinás conmigo por el chat del pedido."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
        />
        <span className="text-label-md text-on-surface-variant mt-1 inline-block">
          Se muestra al cliente en tu comercio. Piki es intermediario: los
          cambios los coordinás directamente vos con el cliente.
        </span>
      </Field>

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          checked={b.accepts_scheduled}
          onChange={(e) =>
            setB({ ...b, accepts_scheduled: e.target.checked })
          }
          className="accent-primary"
        />
        Acepto pedidos programados
      </label>

      <div>
        <label className="flex items-center gap-2 text-body-sm">
          <input
            type="checkbox"
            checked={b.accepts_cash}
            onChange={(e) => setB({ ...b, accepts_cash: e.target.checked })}
            className="accent-primary"
          />
          Acepto pago en efectivo (además de Mercado Pago)
        </label>
        <span className="text-label-md text-on-surface-variant mt-1 inline-block">
          Mercado Pago siempre está habilitado. Si destildás esto, tu comercio
          acepta solo Mercado Pago y aparece con la etiqueta “Solo Mercado
          Pago”.
        </span>
      </div>
      </div>{/* ── fin columna derecha ── */}
      </div>{/* ── fin grilla ── */}

      {error && (
        <p className="mt-4 text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* En desktop el botón no ocupa todo el ancho de la tarjeta doble: un
          botón de un metro es de celular. Va a la derecha, donde termina el
          recorrido visual del formulario. */}
      <button
        type="button"
        disabled={pending}
        onClick={submit}
        className="mt-4 w-full lg:w-fit lg:ml-auto lg:px-10 bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Guardar cambios
      </button>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
