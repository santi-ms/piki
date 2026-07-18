"use client";

import { useEffect, useRef, useState } from "react";
import type {
  Map as LeafletMap,
  Marker as LeafletMarker,
  Polyline as LeafletPolyline,
} from "leaflet";
import "leaflet/dist/leaflet.css";
import { createClient } from "@/lib/supabase/client";

type MapData = {
  business: { name: string; lat: number; lng: number };
  address: { lat: number; lng: number; label?: string | null };
  rider_id: string | null;
  rider: { lat: number; lng: number; updated_at: string } | null;
};

// Map shown to the customer once the order is past ready_for_pickup, and to
// the rider as soon as they're going to retire (awaiting_rider → delivered).
// 'mode' picks the audience so we can extend defaults later if needed.
export function OrderTrackingMap({
  orderId,
  status,
  mode = "customer",
  className = "",
}: {
  orderId: string;
  status: string;
  mode?: "customer" | "rider";
  className?: string;
}) {
  const visible =
    mode === "rider"
      ? status === "awaiting_rider" ||
        status === "ready_for_pickup" ||
        status === "picked_up" ||
        status === "in_transit"
      : status === "pending_business" ||
        status === "preparing" ||
        status === "ready_for_pickup" ||
        status === "awaiting_rider" ||
        status === "picked_up" ||
        status === "in_transit";
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const businessMarkerRef = useRef<LeafletMarker | null>(null);
  const addressMarkerRef = useRef<LeafletMarker | null>(null);
  const riderMarkerRef = useRef<LeafletMarker | null>(null);
  const routeRef = useRef<LeafletPolyline | null>(null);

  const [data, setData] = useState<MapData | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Initial fetch.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const supabase = createClient();
    supabase
      .rpc("get_order_map_data", { p_order_id: orderId })
      .then(({ data: d, error: err }) => {
        if (cancelled) return;
        if (err) {
          setError(err.message);
          return;
        }
        setData(d as MapData);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, visible]);

  // Realtime: when the assigned rider's row updates, refresh just the rider
  // pin. Reconnects on drop instead of dying silently (see OrdersWatcher for
  // the same pattern) — otherwise a dropped channel leaves the pin frozen
  // for the rest of the tracking session.
  useEffect(() => {
    if (!data?.rider_id) return;
    const riderId = data.rider_id;
    const supabase = createClient();
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    // The realtime payload doesn't carry the geography column nicely, so
    // re-fetch the rider's coords via the RPC (it's cheap and stays
    // RLS-correct) instead of reading the update payload directly.
    const refetchRiderPos = () => {
      supabase
        .rpc("get_order_map_data", { p_order_id: orderId })
        .then(({ data: d }) => {
          if (cancelled || !d) return;
          setData((prev) => (prev ? { ...prev, rider: (d as MapData).rider } : prev));
        });
    };

    const connect = () => {
      if (cancelled) return;
      channel = supabase
        .channel(`rider-loc:${riderId}`)
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "riders", filter: `id=eq.${riderId}` },
          refetchRiderPos,
        )
        .subscribe((status) => {
          if (cancelled) return;
          if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            if (channel) supabase.removeChannel(channel);
            retryTimer = setTimeout(() => {
              connect();
              refetchRiderPos();
            }, 3000);
          }
        });
    };
    connect();

    const onVisible = () => {
      if (document.visibilityState === "visible") refetchRiderPos();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      if (retryTimer) clearTimeout(retryTimer);
      if (channel) supabase.removeChannel(channel);
    };
  }, [data?.rider_id, orderId]);

  // Initialise the map once we have at least business + address.
  useEffect(() => {
    if (!containerRef.current || !data || mapRef.current) return;
    let cleaned = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cleaned || !containerRef.current) return;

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

      const bounds = L.latLngBounds(
        [data.business.lat, data.business.lng],
        [data.address.lat, data.address.lng],
      );
      const map = L.map(containerRef.current, {
        zoomControl: true,
        attributionControl: true,
      }).fitBounds(bounds.pad(0.4));
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "© OpenStreetMap",
      }).addTo(map);

      const businessIcon = L.divIcon({
        className: "",
        html: `<div style="background:#ea580c;color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">🏪</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const addressIcon = L.divIcon({
        className: "",
        html: `<div style="background:#006493;color:#fff;width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;box-shadow:0 2px 6px rgba(0,0,0,.3);border:2px solid #fff">📍</div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      businessMarkerRef.current = L.marker(
        [data.business.lat, data.business.lng],
        { icon: businessIcon, title: data.business.name },
      ).addTo(map);
      addressMarkerRef.current = L.marker(
        [data.address.lat, data.address.lng],
        { icon: addressIcon, title: data.address.label ?? "Entrega" },
      ).addTo(map);

      routeRef.current = L.polyline(
        [
          [data.business.lat, data.business.lng],
          [data.address.lat, data.address.lng],
        ],
        { color: "#ea580c", weight: 2, opacity: 0.4, dashArray: "6, 8" },
      ).addTo(map);

      mapRef.current = map;
      requestAnimationFrame(() => map.invalidateSize());
    })();

    return () => {
      cleaned = true;
      [businessMarkerRef, addressMarkerRef, riderMarkerRef, routeRef].forEach(
        (r) => {
          r.current?.remove();
          r.current = null;
        },
      );
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [data]);

  // Update rider marker whenever rider coords change.
  useEffect(() => {
    if (!mapRef.current || !data?.rider) return;
    (async () => {
      const L = (await import("leaflet")).default;
      const map = mapRef.current!;
      const pos: [number, number] = [data.rider!.lat, data.rider!.lng];
      if (!riderMarkerRef.current) {
        const riderIcon = L.divIcon({
          className: "",
          html: `<div style="background:#fff;color:#ea580c;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 2px 8px rgba(234,88,12,.5);border:3px solid #ea580c">🛵</div>`,
          iconSize: [38, 38],
          iconAnchor: [19, 19],
        });
        riderMarkerRef.current = L.marker(pos, {
          icon: riderIcon,
          title: "Rider",
          zIndexOffset: 1000,
        }).addTo(map);
      } else {
        riderMarkerRef.current.setLatLng(pos);
      }
      const bounds = L.latLngBounds(pos, [
        data.address.lat,
        data.address.lng,
      ]);
      map.fitBounds(bounds.pad(0.4), { animate: true, maxZoom: 16 });
    })();
  }, [data?.rider]);

  if (!visible) return null;
  if (error) {
    return (
      <section className={`bg-error-container/30 text-on-error-container rounded-2xl p-4 mb-4 ${className}`}>
        No pudimos cargar el mapa de seguimiento: {error}
      </section>
    );
  }
  if (!data) {
    return (
      <section className={`bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 ${className}`}>
        <p className="text-body-sm text-on-surface-variant">Cargando mapa…</p>
      </section>
    );
  }

  return (
    <section className={`bg-surface-container-lowest rounded-2xl overflow-hidden shadow-card mb-4 ${className}`}>
      <div ref={containerRef} style={{ height: 280, width: "100%" }} />
      {!data.rider ? (
        <p className="text-label-md text-on-surface-variant px-4 py-2">
          Esperando ubicación del rider…
        </p>
      ) : null}
    </section>
  );
}
