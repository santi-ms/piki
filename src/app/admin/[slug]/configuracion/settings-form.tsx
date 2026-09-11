"use client";

import { useState, useTransition } from "react";
import { pedirUbicacion } from "@/lib/geolocate";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { MapPin } from "@/components/icons";
import { ImageUploader } from "@/components/image-uploader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateBusinessSettingsAction } from "./actions";
import { cityBounds } from "@/lib/geo";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import type { PlaceLocation } from "@/lib/places";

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
  solo_encargo: boolean;
  /** "HH:MM" o null. Sólo tiene sentido con solo_encargo. */
  entrega_desde: string | null;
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
  const [coordsFromGoogle, setCoordsFromGoogle] = useState(false);

  // El dueño elige la dirección de una lista de Google, igual que el cliente
  // cuando carga la suya. Antes acá corría un geocoding contra Nominatim que se
  // disparaba solo con cada tecla de la calle: como no interpola alturas,
  // cuando el número no estaba mapeado devolvía el centro de la calle y pisaba
  // las coordenadas buenas que el comercio ya tenía guardadas. Editar el barrio
  // o corregir una falta de ortografía en la calle alcanzaba para mover el pin
  // a otra cuadra sin que nadie lo pidiera — y de ahí sale cada pedido.
  const onPickPlace = (place: PlaceLocation) => {
    setCoords({ lat: place.lat, lng: place.lng });
    setCoordsFromGoogle(true);
    setB((prev) => ({
      ...prev,
      street: place.street ?? prev.street,
      number: place.number ?? prev.number,
    }));
  };

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés marcar tu local arrastrando el pin.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
    setCoordsFromGoogle(false);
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
        solo_encargo: b.solo_encargo,
        entrega_desde: b.entrega_desde,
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
          className="w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md border border-outline-variant/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40 resize-none"
        />
      </Field>

      <Input
        label="Teléfono de contacto"
        type="tel"
        value={b.phone}
        onChange={(e) => setB({ ...b, phone: e.target.value })}
      />

      {/* Elegir de la lista llena calle y altura y mueve el pin a la puerta.
          Los campos de abajo quedan editables por si hay que corregir algo, y
          tocarlos ya no mueve el pin: la ubicación sólo cambia si el dueño
          elige una dirección, arrastra el pin o usa su GPS. */}
      <AddressAutocomplete
        center={{ lat: anchorLat, lng: anchorLng }}
        onPick={onPickPlace}
        label="Buscá la dirección de tu local"
        placeholder="Ej: Rivadavia 457"
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Input
            label="Calle"
            value={b.street}
            onChange={(e) => setB({ ...b, street: e.target.value })}
          />
        </div>
        <div className="col-span-1">
          <Input
            label="Número"
            value={b.number}
            onChange={(e) => setB({ ...b, number: e.target.value })}
          />
        </div>
      </div>

      <Input
        label="Barrio"
        value={b.neighborhood}
        onChange={(e) => setB({ ...b, neighborhood: e.target.value })}
      />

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
              // Medía 16px de alto: text-label-md sin padding. Es el control
              // que fija de dónde sale cada envío, así que tiene que poder
              // tocarse. Los márgenes negativos compensan el padding para que
              // la fila siga alineada con el texto de al lado.
              className="shrink-0 text-label-md font-semibold text-primary disabled:opacity-50 -my-3.5 py-3.5 -mr-2 pr-2"
            >
              {locating ? "Localizando…" : "Usar mi ubicación"}
            </button>
          </div>
          {coordsFromGoogle && (
            <p className="text-label-md text-success mt-1">
              Revisá que el pin esté en la puerta. Si no, arrastralo.
            </p>
          )}
          <p className="text-label-md text-on-surface-variant mt-1">
            Desde acá sale cada pedido. Si el pin está mal, la distancia y el
            costo de envío que ve el cliente quedan mal.
          </p>
        </div>
        <LocationPicker
          lat={coords.lat}
          lng={coords.lng}
          bounds={cityBounds(anchorLat, anchorLng)}
          onChange={(p) => {
            setCoords(p);
            setCoordsFromGoogle(false);
          }}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Input
          label="Mínimo del pedido (ARS)"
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
        />
        <Input
          label="Tiempo de preparación (min)"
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
        />
      </div>

      <Input
        label="Radio máximo de entrega (km, opcional)"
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
        hint="Dejá vacío para entregar en toda la zona de Piki. Si seteás un valor, tus pedidos van a llegar como máximo a esa distancia desde tu local."
      />

      <Field label="Política de cambios y devoluciones (opcional)">
        <textarea
          value={b.return_policy}
          onChange={(e) => setB({ ...b, return_policy: e.target.value })}
          rows={3}
          maxLength={400}
          placeholder="Ej: Aceptamos cambios por talle dentro de 7 días. Coordinás conmigo por el chat del pedido."
          className="w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md border border-outline-variant/60 focus:outline-none focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/40 resize-none"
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
            checked={b.solo_encargo}
            onChange={(e) => setB({ ...b, solo_encargo: e.target.checked })}
            className="accent-primary"
          />
          Trabajo solo por encargo
        </label>
        <span className="text-label-md text-on-surface-variant mt-1 inline-block">
          Tu horario pasa a ser cuándo tomás pedidos, no cuándo entregás. Nadie
          te va a poder pedir &ldquo;para ahora&rdquo;.
        </span>
        {b.solo_encargo && (
          <div className="mt-3">
            <label
              htmlFor="entrega-desde"
              className="block text-label-md font-semibold text-on-surface mb-1"
            >
              Entrego a partir de las
            </label>
            <input
              id="entrega-desde"
              type="time"
              required
              value={b.entrega_desde ?? ""}
              onChange={(e) => setB({ ...b, entrega_desde: e.target.value })}
              className="min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface focus:outline-2 focus:outline-primary"
            />
            <span className="text-label-md text-on-surface-variant mt-1 block">
              El cliente elige la hora de entrega desde ahí en adelante, y solo
              en los días que tenés cargados como abiertos.
            </span>
          </div>
        )}
      </div>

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
          recorrido visual del formulario. El `flex` pisa al `inline-flex` del
          botón: en una caja inline el `ml-auto` no empuja nada y quedaba a la
          izquierda. */}
      <Button
        type="button"
        size="lg"
        block
        loading={pending}
        onClick={submit}
        className="mt-4 flex lg:w-fit lg:ml-auto lg:px-10"
      >
        Guardar cambios
      </Button>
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
