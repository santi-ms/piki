"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

// Active broadcast statuses — the rider is en route, customer wants to see them.
const ACTIVE = new Set(["picked_up", "in_transit"]);

// Throttle: only emit a new position if >= 7 seconds have passed AND
// >= ~25 metres have been travelled since the last sent point.
const MIN_INTERVAL_MS = 7_000;
const MIN_DISTANCE_M = 25;

function metresBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Silent component the rider page mounts when there's an active delivery.
// Streams the rider's GPS coords to the server via update_rider_location RPC
// so the customer's map can follow along in real time.
export function RiderLocationBroadcaster({ status }: { status: string }) {
  const lastSentRef = useRef<{ lat: number; lng: number; t: number } | null>(
    null,
  );

  useEffect(() => {
    if (!ACTIVE.has(status)) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) return;

    const supabase = createClient();
    let cancelled = false;

    const send = async (lat: number, lng: number) => {
      const now = Date.now();
      const prev = lastSentRef.current;
      if (
        prev &&
        now - prev.t < MIN_INTERVAL_MS &&
        metresBetween(prev, { lat, lng }) < MIN_DISTANCE_M
      ) {
        return;
      }
      const { error } = await supabase.rpc("update_rider_location", {
        p_lat: lat,
        p_lng: lng,
      });
      if (!error && !cancelled) {
        lastSentRef.current = { lat, lng, t: now };
      }
    };

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (cancelled) return;
        send(pos.coords.latitude, pos.coords.longitude);
      },
      (err) => {
        console.warn("Rider location watch error", err);
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
    );

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [status]);

  return null;
}
