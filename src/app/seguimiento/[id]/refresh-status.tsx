"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export function RefreshStatus({ updatedAt, closed }: { updatedAt: string; closed: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [online, setOnline] = useState(true);

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    const refresh = () => {
      sync();
      if (!closed && navigator.onLine && document.visibilityState === "visible") {
        startTransition(() => router.refresh());
      }
    };
    sync();
    const timer = window.setInterval(refresh, 20_000);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", sync);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", sync);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [closed, router]);

  return (
    <div className="my-4 flex items-center justify-between gap-3">
      <p role="status" className="text-body-sm text-on-surface-variant">
        {!online ? "Sin conexión. El estado puede estar desactualizado." : pending ? "Actualizando…" : `Última consulta: ${new Date(updatedAt).toLocaleTimeString("es-AR", { timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit" })}`}
      </p>
      <button type="button" disabled={pending || !online} onClick={() => startTransition(() => router.refresh())}
        className="min-h-11 px-3 text-body-sm font-semibold text-primary disabled:opacity-60">
        Actualizar
      </button>
    </div>
  );
}
