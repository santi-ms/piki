"use client";

import { useEffect, useRef } from "react";
import type { Map as LeafletMap, Marker as LeafletMarker } from "leaflet";
import "leaflet/dist/leaflet.css";

// Small interactive map preview with a draggable pin. Used in checkout so the
// customer can confirm visually that the address we geocoded is right and
// nudge the pin to fix it if not.
export function LocationPicker({
  lat,
  lng,
  onChange,
  className = "",
}: {
  lat: number;
  lng: number;
  onChange: (next: { lat: number; lng: number }) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<LeafletMarker | null>(null);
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

      const map = L.map(containerRef.current, {
        center: [lat, lng],
        zoom: 16,
        zoomControl: true,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      marker.on("dragend", () => {
        const p = marker.getLatLng();
        onChangeRef.current({ lat: p.lat, lng: p.lng });
      });

      mapRef.current = map;
      markerRef.current = marker;

      // Make sure Leaflet measures the container correctly. If the picker
      // mounts inside a parent that resizes (mode toggles, etc.) the first
      // size read can be stale.
      requestAnimationFrame(() => map.invalidateSize());
    })();

    return () => {
      cleanedUp = true;
      markerRef.current?.remove();
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the marker + viewport in sync when the parent updates coords
  // (e.g. after geocoding or hitting 'Usar mi ubicación').
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.setView([lat, lng], mapRef.current.getZoom(), {
      animate: true,
    });
  }, [lat, lng]);

  return (
    <div
      ref={containerRef}
      className={`w-full rounded-xl overflow-hidden border border-outline-variant/60 ${className}`}
      style={{ height: 220 }}
    />
  );
}
