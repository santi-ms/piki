"use client";

import { useEffect, useRef } from "react";
import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
} from "leaflet";
import "leaflet/dist/leaflet.css";

// Bounding box around Oberá. Keeps both the map viewport and the draggable
// pin from wandering off to other cities. Must match the Nominatim viewbox
// used in checkout-form.tsx so the UX is consistent.
const OBERA_BOUNDS: [[number, number], [number, number]] = [
  [-27.65, -55.4], // south-west [lat, lng]
  [-27.3, -54.85], // north-east [lat, lng]
];

function clampToBounds(lat: number, lng: number) {
  return {
    lat: Math.min(Math.max(lat, OBERA_BOUNDS[0][0]), OBERA_BOUNDS[1][0]),
    lng: Math.min(Math.max(lng, OBERA_BOUNDS[0][1]), OBERA_BOUNDS[1][1]),
  };
}

// Small interactive map preview with a draggable customer pin. If a
// `business` location is supplied (during checkout from a known comercio),
// also drops a fixed pin for the comercio and a dashed line between both
// so the customer sees the distance visually.
export function LocationPicker({
  lat,
  lng,
  onChange,
  business,
  className = "",
}: {
  lat: number;
  lng: number;
  onChange: (next: { lat: number; lng: number }) => void;
  business?: { lat: number; lng: number; name?: string | null } | null;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
  const businessMarkerRef = useRef<LeafletMarker | null>(null);
  const routeRef = useRef<LeafletPolyline | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  // Initialise the map once on mount. Leaflet is loaded dynamically because
  // it touches `window` and would break Next's server build otherwise.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cleanedUp = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cleanedUp || !containerRef.current) return;

      // The default Leaflet marker icon assumes specific asset paths that
      // don't resolve under bundlers. Point them at the CDN.
      const Icon = L.Icon.Default.prototype as unknown as {
        _getIconUrl?: unknown;
      };
      delete Icon._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        shadowUrl:
          "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
      });

      const bounds = L.latLngBounds(OBERA_BOUNDS[0], OBERA_BOUNDS[1]);
      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 16,
        minZoom: 13,
        zoomControl: true,
        attributionControl: true,
        maxBounds: bounds,
        maxBoundsViscosity: 1.0,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        const clamped = clampToBounds(p.lat, p.lng);
        if (clamped.lat !== p.lat || clamped.lng !== p.lng) {
          marker.setLatLng([clamped.lat, clamped.lng]);
        }
        onChangeRef.current(clamped);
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
          html: `<div style="background:#ea580c;color:#fff;width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪</div>`,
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
          color: "#ea580c",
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
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-outline-variant/60 ${className}`}
      style={{ height: 240 }}
    />
  );
}
