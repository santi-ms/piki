"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
} from "leaflet";
import "leaflet/dist/leaflet.css";

type Bounds = [[number, number], [number, number]];

// Fallback histórico (Oberá) — el llamador debería pasar `bounds` acorde
// a la ciudad activa (ver cityBounds en lib/geo.ts).
const OBERA_BOUNDS: Bounds = [
  [-27.65, -55.4], // south-west [lat, lng]
  [-27.3, -54.85], // north-east [lat, lng]
];

function clampToBounds(lat: number, lng: number, bounds: Bounds) {
  return {
    lat: Math.min(Math.max(lat, bounds[0][0]), bounds[1][0]),
    lng: Math.min(Math.max(lng, bounds[0][1]), bounds[1][1]),
  };
}

// Small interactive map preview with a draggable customer pin. If a
// `business` location is supplied (during checkout from a known comercio),
// also drops a fixed pin for the comercio and a dashed line between both
// so the customer sees the distance visually. `bounds` acota tanto el
// viewport como el pin arrastrable a la ciudad activa — sin esto, un
// usuario en otra ciudad quedaría clampeado a la zona de Oberá.
export function LocationPicker({
  lat,
  lng,
  onChange,
  business,
  bounds = OBERA_BOUNDS,
  className = "",
}: {
  lat: number;
  lng: number;
  onChange: (next: { lat: number; lng: number }) => void;
  business?: { lat: number; lng: number; name?: string | null } | null;
  bounds?: Bounds;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const businessMarkerRef = useRef<LeafletMarker | null>(null);
  const routeRef = useRef<LeafletPolyline | null>(null);
  const onChangeRef = useRef(onChange);
  const boundsRef = useRef(bounds);
  // El mapa arranca sin arrastre para no comerse el scroll del formulario.
  // Lo habilita un toque suelto sobre el mapa (ver el efecto de montaje);
  // este estado sólo decide si se sigue mostrando el cartel que lo anuncia.
  const [mapaLiberado, setMapaLiberado] = useState(false);

  // Los refs se refrescan en un efecto y no durante el render: asignarlos en
  // el cuerpo del componente es lo que marca react-hooks/refs, porque un
  // render descartado dejaría el ref con un valor que nunca se usó. El
  // useRef inicial ya trae el valor correcto en el primer render, así que
  // esto sólo cubre las actualizaciones.
  useEffect(() => {
    onChangeRef.current = onChange;
    boundsRef.current = bounds;
  });

  // Initialise the map once on mount. Leaflet is loaded dynamically because
  // it touches `window` and would break Next's server build otherwise.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cleanedUp = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cleanedUp || !containerRef.current) return;

      // El pin se dibuja acá y no se descarga: antes eran tres imágenes de
      // unpkg.com, o sea que el elemento MÁS importante de la pantalla —el que
      // hay que arrastrar para marcar dónde entregar— dependía de que
      // respondiera un servidor ajeno. Si no cargaba, no había pin que
      // arrastrar y la persona no podía terminar el pedido.
      //
      // Va en el naranja de marca en vez del azul genérico de Leaflet, y más
      // grande que el default (42px) porque es un objetivo que se agarra con
      // el dedo. Mismo enfoque que el marcador del comercio, más abajo.
      const pinCliente = L.divIcon({
        className: "",
        html:
          '<svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg">' +
          '<ellipse cx="17" cy="39" rx="7" ry="2.5" fill="rgba(0,0,0,.25)"/>' +
          '<path d="M17 1C8.7 1 2 7.7 2 16c0 10.5 13.1 21.6 13.7 22.1a2 2 0 0 0 2.6 0C18.9 37.6 32 26.5 32 16 32 7.7 25.3 1 17 1z" ' +
          'fill="#C43E00" stroke="#fff" stroke-width="2.5"/>' +
          '<circle cx="17" cy="16" r="5.5" fill="#fff"/>' +
          "</svg>",
        iconSize: [34, 42],
        iconAnchor: [17, 40],
      });

      const initialBounds = L.latLngBounds(
        boundsRef.current[0],
        boundsRef.current[1],
      );
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 16,
        minZoom: 13,
        zoomControl: true,
        attributionControl: true,
        maxBounds: initialBounds,
        maxBoundsViscosity: 1.0,
        // El mapa arranca sin arrastre: mide 240px de alto en medio de un
        // formulario, así que bajando con el pulgar el dedo caía adentro y en
        // vez de scrollear la página se movía el mapa — la persona quedaba
        // trabada a mitad del formulario sin entender por qué. Lo habilita un
        // toque suelto sobre el propio mapa (map.on("click"), más abajo). El
        // marcador se arrastra desde el primer momento porque tiene su propio
        // manejador y nada lo tapa: ajustar el pin es de un solo gesto.
        dragging: false,
        scrollWheelZoom: false,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const marker = L.marker([lat, lng], {
        draggable: true,
        icon: pinCliente,
      }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        const clamped = clampToBounds(p.lat, p.lng, boundsRef.current);
        if (clamped.lat !== p.lat || clamped.lng !== p.lng) {
          marker.setLatLng([clamped.lat, clamped.lng]);
        }
        onChangeRef.current(clamped);
      });

      // Un toque suelto sobre el mapa habilita el arrastre. Va acá y no en una
      // capa por encima, porque una capa taparía también el pin: `click` de
      // Leaflet no se dispara al arrastrar el marcador, así que ajustar el pin
      // sigue siendo de un solo gesto y mover el mapa cuesta un toque previo,
      // que es lo que anuncia el cartel.
      map.on("click", () => {
        map.dragging.enable();
        setMapaLiberado(true);
      });

      mapRef.current = map;
      markerRef.current = marker;

      requestAnimationFrame(() => map.invalidateSize());
    })();

    return () => {
      cleanedUp = true;
      [markerRef, businessMarkerRef, routeRef].forEach((r) => {
        r.current?.remove();
        r.current = null;
      });
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the customer marker in sync with parent coords.
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    if (!business) {
      mapRef.current.setView([lat, lng], mapRef.current.getZoom(), {
        animate: true,
      });
    }
  }, [lat, lng, business]);

  // Si cambian los bounds (ej: el usuario elige otra ciudad en el wizard
  // de alta), reajustamos el maxBounds del mapa ya montado.
  useEffect(() => {
    if (!mapRef.current) return;
    (async () => {
      const L = (await import("leaflet")).default;
      mapRef.current?.setMaxBounds(L.latLngBounds(bounds[0], bounds[1]));
    })();
  }, [bounds]);

  // Render / update the business marker + the dashed line from comercio to
  // customer pin. Also fit the viewport so both pins are visible.
  useEffect(() => {
    if (!mapRef.current) return;
    if (!business) {
      businessMarkerRef.current?.remove();
      businessMarkerRef.current = null;
      routeRef.current?.remove();
      routeRef.current = null;
      return;
    }
    (async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current!;
      const businessPos: [number, number] = [business.lat, business.lng];
      const customerPos: [number, number] = [lat, lng];

      if (!businessMarkerRef.current) {
        const businessIcon = L.divIcon({
          className: "",
          html: `<div style="background:#C43E00;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪</div>`,
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });
        businessMarkerRef.current = L.marker(businessPos, {
          icon: businessIcon,
          title: business.name ?? "Comercio",
        }).addTo(map);
      } else {
        businessMarkerRef.current.setLatLng(businessPos);
      }

      if (!routeRef.current) {
        routeRef.current = L.polyline([businessPos, customerPos], {
          color: "#C43E00",
          weight: 2,
          opacity: 0.5,
          dashArray: "6, 8",
        }).addTo(map);
      } else {
        routeRef.current.setLatLngs([businessPos, customerPos]);
      }

      map.fitBounds(L.latLngBounds(businessPos, customerPos).pad(0.3), {
        animate: true,
        maxZoom: 16,
      });
    })();
  }, [business, lat, lng]);

  return (
    <div className={`relative w-full ${className}`}>
      <div
        ref={containerRef}
        className="w-full rounded-xl overflow-hidden border border-outline-variant/60"
        style={{ height: 240 }}
      />
      {/* Sólo el cartel: la capa NO intercepta el gesto.
          Antes esto era un <button> a pantalla completa sobre el mapa, y como
          tapaba también el pin, el primer intento de arrastrarlo no hacía
          nada — sin movimiento y sin aviso. Justo el gesto más importante de
          esta pantalla, en el paso donde se define adónde va el pedido.
          Ahora quien habilita el arrastre es el propio `click` del mapa (ver
          el efecto de montaje), así que el pin conserva su manejador y se
          mueve desde el primer toque. Que el mapa arranque con dragging:false
          es lo que evita que se coma el scroll del formulario; esta capa nunca
          hizo falta para eso. */}
      {!mapaLiberado && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[400] flex justify-center pb-4">
          <span className="text-label-md font-semibold bg-on-surface/75 text-on-primary px-3 py-1.5 rounded-full backdrop-blur-sm">
            Tocá el mapa para moverlo
          </span>
        </div>
      )}
    </div>
  );
}
