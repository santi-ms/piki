"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import "leaflet/dist/leaflet.css";
import { Bike, Check, MapPin, Store } from "@/components/icons";

export type RoutePoint = { lat: number; lng: number };

// Etapas que ve el cliente, en orden. Cada `status` de la orden cae en una de
// ellas; `index` es la etapa activa.
const STEPS = [
  { label: "Pedido recibido", hint: "El comercio ya lo tiene en pantalla." },
  { label: "Confirmado", hint: "Están preparando lo tuyo." },
  { label: "Listo para retirar", hint: "Esperando que lo retiren." },
  { label: "En camino", hint: "Ya salió con tu pedido." },
  { label: "Entregado", hint: "¡Que lo disfrutes!" },
] as const;

// Cuando lo lleva el repartidor del comercio no hay ningún rider de Piki de
// quien hablar, así que las etapas nombran a quien realmente aparece.
const EXTERNAL_HINTS: Record<number, string> = {
  2: "El comercio sale con su propio repartidor.",
  3: "El repartidor del comercio salió con tu pedido.",
};

const STEP_BY_STATUS: Record<string, number> = {
  pending_payment: 0,
  pending_business: 0,
  preparing: 1,
  ready_for_pickup: 2,
  awaiting_rider: 2,
  picked_up: 3,
  in_transit: 3,
  delivered: 4,
};

// Estados en los que el recorrido ya no significa nada (el pedido se cerró
// sin entregarse). El aviso de cancelación/rechazo ocupa ese lugar.
const CLOSED = new Set(["cancelled", "rejected_by_business"]);

function formatKm(km: number): string {
  return `${km.toFixed(1).replace(".", ",")} km`;
}

/**
 * Mapa de referencia del pedido: comercio, domicilio de entrega y la
 * distancia entre ambos, más las etapas por las que va pasando el pedido.
 *
 * A propósito NO muestra la posición del rider: el cliente ve el recorrido
 * que va a hacer su pedido, no dónde está la persona que lo lleva.
 */
export function OrderRouteMap({
  business,
  address,
  distanceKm,
  status,
  externalDelivery = false,
  className = "",
}: {
  business: { name: string | null } & RoutePoint;
  address: { label: string | null } & RoutePoint;
  distanceKm: number | null;
  status: string;
  externalDelivery?: boolean;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  const businessName = business.name ?? "El comercio";
  const addressLabel = address.label ?? "Tu dirección";

  // El efecto depende de que el pedido esté cerrado o no, NO del status crudo.
  //
  // Con `status` como dependencia, el mapa se destruía y se volvía a construir
  // en cada transición —confirmado, listo, retirado, en camino, entregado—, y
  // con OrdersWatcher esas transiciones llegan solas por realtime. Son cinco
  // reconstrucciones completas por pedido: se pierde el <div>, se vuelve a
  // crear el mapa y se vuelven a bajar TODOS los mosaicos de OpenStreetMap.
  // El parpadeo caía justo en el momento en que la persona está mirando la
  // pantalla, que es exactamente cuando el pedido va cambiando de estado.
  //
  // La dependencia igual hace falta en la forma booleana: cuando el pedido se
  // cancela el componente devuelve null, y sin que el efecto se vuelva a
  // ejecutar el mapa quedaría vivo apuntando a un nodo que ya no está.
  const cerrado = CLOSED.has(status);

  useEffect(() => {
    if (cerrado) return;
    if (!containerRef.current || mapRef.current) return;
    let cleaned = false;

    (async () => {
      try {
        const L = (await import("leaflet")).default;
        if (cleaned || !containerRef.current) return;

        // Mapa de referencia, no de navegación: sin arrastre ni zoom para que
        // no se coma el scroll de la página en el celular.
        const map = L.map(containerRef.current, {
          zoomControl: false,
          attributionControl: true,
          dragging: false,
          scrollWheelZoom: false,
          touchZoom: false,
          doubleClickZoom: false,
          boxZoom: false,
          keyboard: false,
        });
        map.fitBounds(
          L.latLngBounds(
            [business.lat, business.lng],
            [address.lat, address.lng],
          ).pad(0.45),
          { maxZoom: 16 },
        );

        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "© OpenStreetMap",
        }).addTo(map);

        // divIcon en vez de las imágenes por defecto de Leaflet: evita
        // depender de un CDN externo para que se vean los pines.
        const pin = (bg: string, glyph: string) =>
          L.divIcon({
            className: "",
            html: `<div style="background:${bg};color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:15px;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">${glyph}</div>`,
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          });

        L.marker([business.lat, business.lng], {
          icon: pin("#C43E00", "🏪"),
          title: businessName,
          interactive: false,
          keyboard: false,
        }).addTo(map);
        L.marker([address.lat, address.lng], {
          icon: pin("#006493", "📍"),
          title: addressLabel,
          interactive: false,
          keyboard: false,
        }).addTo(map);

        L.polyline(
          [
            [business.lat, business.lng],
            [address.lat, address.lng],
          ],
          { color: "#C43E00", weight: 3, opacity: 0.5, dashArray: "6, 8" },
        ).addTo(map);

        mapRef.current = map;
        requestAnimationFrame(() => map.invalidateSize());
      } catch {
        if (!cleaned) setMapFailed(true);
      }
    })();

    return () => {
      cleaned = true;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [
    business.lat,
    business.lng,
    address.lat,
    address.lng,
    businessName,
    addressLabel,
    cerrado,
  ]);

  if (cerrado) return null;

  const current = STEP_BY_STATUS[status] ?? 0;

  return (
    <section
      className={`bg-surface-container-lowest rounded-2xl overflow-hidden shadow-card mb-4 animate-slide-up ${className}`}
      style={{ animationDelay: "100ms" }}
      aria-label="Recorrido y estado del pedido"
    >
      {!mapFailed ? (
        <div
          ref={containerRef}
          role="img"
          aria-label={`Mapa del recorrido: desde ${businessName} hasta ${addressLabel}${
            distanceKm !== null ? `, ${formatKm(distanceKm)} de distancia` : ""
          }`}
          className="h-[220px] w-full bg-surface-container-high"
        />
      ) : null}

      <div className="p-5">
        <div className="flex items-start gap-3">
          <Store className="size-5 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-label-md text-on-surface-variant">Retira en</p>
            <p className="text-body-md font-semibold truncate">
              {businessName}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 mt-3">
          <MapPin className="size-5 text-tertiary shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1">
            <p className="text-label-md text-on-surface-variant">Entrega en</p>
            <p className="text-body-md font-semibold truncate">
              {addressLabel}
            </p>
          </div>
        </div>

        {distanceKm !== null ? (
          <div className="flex items-center gap-3 mt-3 pt-3 border-t border-outline-variant/50">
            <Bike className="size-5 text-on-surface-variant shrink-0" />
            <p className="text-body-sm text-on-surface-variant">
              <span className="font-bold text-on-surface">
                {formatKm(distanceKm)}
              </span>{" "}
              entre el comercio y tu domicilio
            </p>
          </div>
        ) : null}

        <ol className="mt-5 relative">
          <div className="absolute left-[11px] top-3 bottom-3 w-px bg-outline-variant/50" />
          {STEPS.map((step, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li
                key={step.label}
                className="relative flex gap-3 pb-4 last:pb-0"
                aria-current={active ? "step" : undefined}
              >
                <div
                  className={`relative z-10 size-[22px] rounded-full shrink-0 flex items-center justify-center border-2 ${
                    done
                      ? "bg-success border-success text-white"
                      : active
                        ? "bg-primary border-primary text-on-primary animate-progress-pulse"
                        : "bg-surface-container-high border-outline-variant"
                  }`}
                >
                  {done ? <Check className="size-3" strokeWidth={3} /> : null}
                </div>
                <div className="min-w-0 flex-1 -mt-0.5">
                  <p
                    className={`text-body-sm ${
                      active
                        ? "font-bold text-primary"
                        : done
                          ? "font-semibold text-on-surface"
                          : "text-on-surface-variant"
                    }`}
                  >
                    {step.label}
                  </p>
                  {active ? (
                    <p className="text-label-md text-on-surface-variant mt-0.5">
                      {(externalDelivery ? EXTERNAL_HINTS[i] : null) ??
                        step.hint}
                    </p>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
