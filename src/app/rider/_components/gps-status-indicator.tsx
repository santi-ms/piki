"use client";

import { useEffect, useState } from "react";

type Status = "ok" | "stale" | "denied" | "unsupported";

// Tiny banner shown on the rider's order detail while in transit. Watches
// navigator.geolocation independently so the rider sees if the GPS feed
// is healthy. If it's stale, the broadcaster is still sending the last
// known position to the server and the customer's map will look frozen —
// the rider needs to know.
const STALE_AFTER_MS = 60_000;

export function GpsStatusIndicator({ active }: { active: boolean }) {
  const [status, setStatus] = useState<Status>("ok");
  const [lastFix, setLastFix] = useState<number | null>(null);

  useEffect(() => {
    if (!active) return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unsupported");
      return;
    }
    const watchId = navigator.geolocation.watchPosition(
      () => {
        setLastFix(Date.now());
        setStatus("ok");
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setStatus("denied");
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 30_000 },
    );
    const interval = setInterval(() => {
      setLastFix((cur) => {
        if (cur && Date.now() - cur > STALE_AFTER_MS) setStatus("stale");
        return cur;
      });
    }, 10_000);
    return () => {
      navigator.geolocation.clearWatch(watchId);
      clearInterval(interval);
    };
  }, [active]);

  if (!active) return null;

  if (status === "ok") {
    return (
      <p className="text-label-md text-success flex items-center gap-1.5 mb-2">
        <span className="size-2 rounded-full bg-success inline-block" />
        GPS conectado · el cliente te ve en tiempo real
      </p>
    );
  }

  const copy: Record<Exclude<Status, "ok">, string> = {
    stale:
      "No estamos recibiendo tu ubicación. Volvé a abrir la app o pasala al frente.",
    denied:
      "Bloqueaste el permiso de ubicación. Activalo desde la configuración del navegador para que el cliente vea dónde estás.",
    unsupported: "Tu dispositivo no soporta GPS. El cliente no va a verte en el mapa.",
  };

  return (
    <p className="text-label-md text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-2 flex items-center gap-1.5">
      <span className="size-2 rounded-full bg-error inline-block" />
      {copy[status]}
    </p>
  );
}
