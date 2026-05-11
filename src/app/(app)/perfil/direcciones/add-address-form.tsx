"use client";

import { useActionState, useState } from "react";
import { addAddressAction } from "./actions";
import { Loader2, MapPin } from "@/components/icons";

const DEFAULT_LAT = -27.4878;
const DEFAULT_LNG = -55.1199;

export function AddAddressForm({ hasAny }: { hasAny: boolean }) {
  const [state, action, pending] = useActionState(addAddressAction, null);
  const [coords, setCoords] = useState({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
  });
  const [locating, setLocating] = useState(false);

  const useMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { timeout: 10000 },
    );
  };

  return (
    <form
      action={action}
      className="space-y-3 bg-surface-container-lowest rounded-2xl p-4 shadow-card"
    >
      <input type="hidden" name="lat" value={coords.lat} />
      <input type="hidden" name="lng" value={coords.lng} />

      <div className="grid grid-cols-2 gap-3">
        <Field label="Etiqueta" name="label" placeholder="Casa, Trabajo…" />
        <div></div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Field label="Calle" name="street" required />
        </div>
        <Field label="Número" name="number" />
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

      <button
        type="button"
        onClick={useMyLocation}
        disabled={locating}
        className="text-label-md font-semibold inline-flex items-center gap-1 text-primary hover:underline"
      >
        {locating ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <MapPin className="size-4" />
        )}
        Usar mi ubicación actual
      </button>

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

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70"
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
