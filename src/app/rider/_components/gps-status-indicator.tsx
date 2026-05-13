"use client";

import { useEffect, useState } from "react";

type Status = "ok" | "stale" | "denied" | "unsupported";

// Compact GPS health pill shown in the order detail header while the rider is
// in transit. Watches navigator.geolocation independently from the
// broadcaster so the rider sees if their feed went stale — the customer's map
// would otherwise look frozen with no warning here.
const STALE_AFTER_MS = 60_000;

const PROBLEM_COPY: Record<Exclude<Status, "ok">, string> = {
  stale:
    "No estamos recibiendo tu ubicación. Volvé a abrir la app o pasala al frente.",
  denied:
    "Bloqueaste el permiso de ubicación. Activalo desde la configuración del navegador.",
  unsupported: "Tu dispositivo no soporta GPS.",
};

export function GpsStatusIndicator({ active }: { active: boolean }) {
  const [status, setStatus] = useState<Status>("ok");
  const [lastFix, setLastFix] = useState<number | null>(null);
  const [expanded, setExpanded] = useState(false);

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
      <span
        className="inline-flex items-center gap-1 text-label-sm text-success font-semibold"
        title="GPS conectado"
      >
        <span className="size-2 rounded-full bg-success inline-block" />
        GPS
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setExpanded((v) => !v)}
      className="inline-flex items-center gap-1 text-label-sm text-on-error-container font-semibold"
      aria-label="Problema con el GPS"
    >
      <span className="size-2 rounded-full bg-error inline-block animate-pulse" />
      GPS
      {expanded && (
        <span className="ml-1 bg-error-container rounded-md px-2 py-0.5 text-label-sm font-medium max-w-[14rem] text-left">
          {PROBLEM_COPY[status]}
        </span>
      )}
    </button>
  );
}
