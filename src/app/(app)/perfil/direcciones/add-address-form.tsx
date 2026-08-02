"use client";

import { useActionState, useEffect, useState } from "react";
import { toast } from "sonner";
import { pedirUbicacion } from "@/lib/geolocate";
import dynamic from "next/dynamic";
import { addAddressAction } from "./actions";
import { Loader2, MapPin } from "@/components/icons";
import { cityBounds, cityNominatimViewbox } from "@/lib/geo";

// Leaflet toca `window` al importar y solo hace falta en este formulario, así
// que lo cargamos lazy (igual que en el checkout).
const LocationPicker = dynamic(
  () => import("@/components/location-picker").then((m) => ({ default: m.LocationPicker })),
  { ssr: false },
);

export function AddAddressForm({
  hasAny,
  defaultLat,
  defaultLng,
  cityName,
}: {
  hasAny: boolean;
  defaultLat: number;
  defaultLng: number;
  cityName: string;
}) {
  const [state, action, pending] = useActionState(addAddressAction, null);
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [coords, setCoords] = useState({ lat: defaultLat, lng: defaultLng });
  const [coordsFromGeocode, setCoordsFromGeocode] = useState(false);
  // Ver checkout-form: una vez que el cliente marcó el pin a mano, el geocoding
  // no vuelve a moverlo. Escribir la calle después de marcar el punto le
  // corría la ubicación por cuadras.
  const [coordsManual, setCoordsManual] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodeMiss, setGeocodeMiss] = useState(false);
  const [locating, setLocating] = useState(false);

  // Geocoding de la dirección escrita vía Nominatim, acotado a la ciudad
  // activa, para no obligar al cliente a arrastrar el pin. Debounced. Si ya
  // eligió coords a mano (mapa / "usar mi ubicación") no lo pisamos salvo que
  // cambie calle/número. Mismo patrón que el checkout.
  useEffect(() => {
    // El pin puesto a mano gana: no lo pisamos por más que sigan escribiendo.
    if (coordsManual) return;
    const s = street.trim();
    const n = number.trim();
    if (s.length < 3) {
      if (coordsFromGeocode) {
        setCoords({ lat: defaultLat, lng: defaultLng });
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
      const viewbox = cityNominatimViewbox(defaultLat, defaultLng);
      const tryQuery = async (q: string) => {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ar&viewbox=${viewbox}&bounded=1&q=${encodeURIComponent(
            q,
          )}`,
          { headers: { "Accept-Language": "es-AR" } },
        );
        const data = (await res.json()) as Array<{ lat: string; lon: string }>;
        return data?.[0] ?? null;
      };
      try {
        const variants = [
          `${s}${n ? ` ${n}` : ""}, ${cityName}`,
          `Avenida ${s}${n ? ` ${n}` : ""}, ${cityName}`,
          `Calle ${s}${n ? ` ${n}` : ""}, ${cityName}`,
          `${s}, ${cityName}`,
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
            setGeocodeMiss(false);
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
  }, [street, number, coordsFromGeocode, coordsManual, defaultLat, defaultLng, cityName]);

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés arrastrar el pin en el mapa.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
    setCoordsFromGeocode(false);
    setCoordsManual(true);
    setGeocodeMiss(false);
  };

  // El pin sigue en el centro de la ciudad y el cliente no lo movió ni lo
  // geocodeamos — no hay ubicación real todavía, no dejamos guardar.
  const usingDefaultCoords =
    !coordsFromGeocode &&
    Math.abs(coords.lat - defaultLat) < 0.0001 &&
    Math.abs(coords.lng - defaultLng) < 0.0001;

  return (
    <form
      action={action}
      className="space-y-3 bg-surface-container-lowest rounded-2xl p-4 shadow-card"
    >
      <input type="hidden" name="lat" value={coords.lat} />
      <input type="hidden" name="lng" value={coords.lng} />

      <div>
        <Field label="Etiqueta" name="label" placeholder="Casa, Trabajo…" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <label className="block col-span-2">
          <span className="text-label-md text-on-surface-variant">
            Calle<span className="text-error"> *</span>
          </span>
          <input
            type="text"
            name="street"
            required
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Número</span>
          <input
            type="text"
            name="number"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Departamento" name="apartment" />
        <Field label="Barrio" name="neighborhood" />
      </div>
      <Field
        label="Referencia (opcional)"
        name="reference"
        placeholder="Casa color amarillo, portón negro…"
      />

      {/* Estado de la ubicación + mapa para marcar el pin */}
      <div className="bg-surface-container-low rounded-xl px-3 py-2">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-body-sm min-w-0">
            <MapPin className="size-4 text-primary shrink-0" />
            <span className="truncate">
              {geocoding
                ? "Buscando ubicación…"
                : coordsFromGeocode
                  ? "Ubicación detectada"
                  : geocodeMiss
                    ? "No encontramos esa dirección"
                    : usingDefaultCoords
                      ? "Sin ubicación todavía"
                      : "Ubicación lista"}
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
        {coordsFromGeocode && !geocoding && (
          <p className="text-label-md text-success mt-1">
            Si el pin no está exacto, arrastralo en el mapa.
          </p>
        )}
        {geocodeMiss && !geocoding && (
          <p className="text-label-md text-on-error-container mt-1">
            Arrastrá el pin en el mapa o tocá &ldquo;Usar mi ubicación&rdquo;.
          </p>
        )}
        {usingDefaultCoords && !geocoding && !geocodeMiss && (
          <p className="text-label-md text-on-surface-variant mt-1">
            Escribí calle y número, arrastrá el pin o tocá &ldquo;Usar mi
            ubicación&rdquo; para marcar dónde entregar.
          </p>
        )}
      </div>
      <LocationPicker
        lat={coords.lat}
        lng={coords.lng}
        bounds={cityBounds(defaultLat, defaultLng)}
        onChange={(p) => {
          setCoords(p);
          setCoordsFromGeocode(false);
          setCoordsManual(true);
          setGeocodeMiss(false);
        }}
      />

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          name="is_default"
          defaultChecked={!hasAny}
          className="size-4 accent-primary"
        />
        Marcar como predeterminada
      </label>

      {state && "error" in state && state.error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {state.error}
        </p>
      ) : null}
      {state && "ok" in state && state.ok ? (
        <p className="text-body-sm text-success bg-primary-container/15 rounded-lg px-3 py-2">
          Dirección agregada.
        </p>
      ) : null}

      {usingDefaultCoords && (
        <p className="text-label-md text-on-surface-variant text-center">
          Marcá la ubicación en el mapa para poder guardar.
        </p>
      )}
      <button
        type="submit"
        disabled={pending || usingDefaultCoords}
        className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-50"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Guardar dirección
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  required,
  placeholder,
}: {
  label: string;
  name: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">
        {label}
        {required && <span className="text-error"> *</span>}
      </span>
      <input
        type="text"
        name={name}
        required={required}
        placeholder={placeholder}
        className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2.5 text-body-md"
      />
    </label>
  );
}
