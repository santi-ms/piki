"use client";

import { useActionState, useState } from "react";
import { toast } from "sonner";
import { pedirUbicacion } from "@/lib/geolocate";
import dynamic from "next/dynamic";
import { addAddressAction } from "./actions";
import { Loader2, MapPin } from "@/components/icons";
import { cityBounds } from "@/lib/geo";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import type { PlaceLocation } from "@/lib/places";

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
  // De dónde salió el punto que se va a guardar. Antes esto lo decidía un
  // geocoding contra Nominatim que corría solo mientras el cliente escribía:
  // como no interpola alturas, cuando el número no estaba mapeado devolvía el
  // centro de la calle y eso quedaba guardado como la casa. Ahora el punto sólo
  // puede venir de que el cliente elija una dirección de la lista de Google, de
  // que arrastre el pin, o de su GPS. Nunca de adivinar.
  const [coordsFromGoogle, setCoordsFromGoogle] = useState(false);
  const [coordsManual, setCoordsManual] = useState(false);
  const [locating, setLocating] = useState(false);

  const onPickPlace = (place: PlaceLocation) => {
    setCoords({ lat: place.lat, lng: place.lng });
    setCoordsFromGoogle(true);
    setCoordsManual(false);
    // Google devuelve calle y altura por separado: llenamos los campos que ya
    // se envían al servidor en vez de pedirle al cliente que los reescriba.
    if (place.street) setStreet(place.street);
    if (place.number) setNumber(place.number);
  };

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés arrastrar el pin en el mapa.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
    setCoordsFromGoogle(false);
    setCoordsManual(true);
  };

  // Sin dirección elegida ni pin movido, el punto sigue siendo el centro de la
  // ciudad: no es la casa de nadie y no se deja guardar.
  const usingDefaultCoords =
    !coordsFromGoogle &&
    !coordsManual &&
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

      {/* Buscador de Google. Elegir de la lista llena calle y altura y deja el
          pin en la puerta; los campos de abajo quedan por si hay que corregir
          algo (una casa sin número, un barrio que Google no conoce). */}
      <AddressAutocomplete
        center={{ lat: defaultLat, lng: defaultLng }}
        onPick={onPickPlace}
        label="Buscá tu dirección"
        placeholder={`Ej: San Martín 1234, ${cityName}`}
      />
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
              {coordsManual
                ? "Marcaste el punto"
                : coordsFromGoogle
                  ? "Ubicación encontrada"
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
        {coordsFromGoogle && (
          <p className="text-label-md text-success mt-1">
            Revisá que el pin esté en tu puerta. Si no, arrastralo.
          </p>
        )}
        {usingDefaultCoords && (
          <p className="text-label-md text-on-surface-variant mt-1">
            Buscá tu dirección arriba, arrastrá el pin o tocá &ldquo;Usar mi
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
          setCoordsFromGoogle(false);
          setCoordsManual(true);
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
