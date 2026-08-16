"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Bell, Loader2 } from "@/components/icons";
import {
  subscribePushAction,
  unsubscribePushAction,
  sendTestPushAction,
} from "@/lib/push/actions";

type Status =
  | "checking"
  | "unsupported"
  | "native"
  | "denied"
  | "off"
  | "on";

// Converts the URL-safe base64 VAPID public key into the Uint8Array that
// pushManager.subscribe expects.
function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; ++i) out[i] = raw.charCodeAt(i);
  return out;
}

const VAPID_PUBLIC = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

type FalloPush = Extract<
  Awaited<ReturnType<typeof import("@/lib/capacitor/push").initCapacitorPush>>,
  { ok: false }
>;

function motivoEnCastellano(r: FalloPush): string {
  switch (r.motivo) {
    case "sin-permiso":
      return "Bloqueaste las notificaciones para Piki. Activalas en Ajustes → Piki → Notificaciones.";
    case "sin-token":
      return `Firebase no entregó un token: ${r.detalle ?? "sin detalle"}`;
    case "no-guardado":
      return `No se pudo guardar el dispositivo: ${r.detalle ?? "sin detalle"}`;
    default:
      return "Esto no está corriendo dentro de la app.";
  }
}

export function PushToggle({
  className = "",
  label = "Avisarme de pedidos",
}: {
  className?: string;
  label?: string;
}) {
  const [status, setStatus] = useState<Status>("checking");
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [nativeError, setNativeError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // On mount, figure out the current state of the browser's permission +
  // subscription so the toggle shows the right thing.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      // La app nativa no usa push web: registra el dispositivo en Firebase por
      // el plugin de Capacitor, que es otro camino. Sin este chequeo, adentro
      // de la app el control decía "tu navegador no soporta notificaciones",
      // que es falso y además deja a la persona sin nada que hacer.
      if (typeof window !== "undefined") {
        const { Capacitor } = await import("@capacitor/core");
        if (Capacitor.isNativePlatform()) {
          if (cancelled) return;
          setStatus("native");
          // Sin forzar: devuelve el resultado del registro que ya corrió al
          // abrir la app. Es el que importa — es el único intento de la sesión
          // que Firebase atiende de verdad. Cualquier reintento posterior cae
          // en el backoff de 24hs y contesta "too many server requests" sin
          // salir a la red, así que el error del botón tapa al que sirve.
          const { initCapacitorPush } = await import("@/lib/capacitor/push");
          const r = await initCapacitorPush();
          if (!cancelled && !r.ok) setNativeError(motivoEnCastellano(r));
          return;
        }
      }

      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        if (!cancelled) setStatus("unsupported");
        return;
      }
      if (Notification.permission === "denied") {
        if (!cancelled) setStatus("denied");
        return;
      }
      try {
        const reg =
          (await navigator.serviceWorker.getRegistration("/sw.js")) ??
          (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.getSubscription();
        if (cancelled) return;
        if (sub) {
          setEndpoint(sub.endpoint);
          setStatus("on");
        } else {
          setStatus("off");
        }
      } catch (err) {
        console.error("push: status check failed", err);
        if (!cancelled) setStatus("off");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const enable = async () => {
    if (!VAPID_PUBLIC) {
      toast.error("Falta configurar las notificaciones del lado del server.");
      return;
    }
    startTransition(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission === "denied") {
          setStatus("denied");
          toast.error(
            "No nos diste permiso. Activá las notificaciones desde la configuración del navegador.",
          );
          return;
        }
        if (permission !== "granted") return;

        const reg =
          (await navigator.serviceWorker.getRegistration("/sw.js")) ??
          (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
        await navigator.serviceWorker.ready;

        const sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
        });
        const raw = sub.toJSON() as {
          endpoint?: string;
          keys?: { p256dh?: string; auth?: string };
        };
        const r = await subscribePushAction({
          endpoint: raw.endpoint ?? sub.endpoint,
          p256dh: raw.keys?.p256dh ?? "",
          auth: raw.keys?.auth ?? "",
          userAgent: navigator.userAgent,
        });
        if ("error" in r) {
          toast.error(r.error);
          await sub.unsubscribe();
          return;
        }
        setEndpoint(sub.endpoint);
        setStatus("on");
        toast.success("Notificaciones activadas");
      } catch (err) {
        console.error("push: subscribe failed", err);
        toast.error("No pudimos activar las notificaciones.");
      }
    });
  };

  const disable = async () => {
    startTransition(async () => {
      try {
        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        const sub = await reg?.pushManager.getSubscription();
        if (sub) {
          const ep = sub.endpoint;
          await sub.unsubscribe();
          await unsubscribePushAction(ep);
        }
        setEndpoint(null);
        setStatus("off");
        toast.success("Notificaciones desactivadas");
      } catch (err) {
        console.error("push: unsubscribe failed", err);
        toast.error("No pudimos desactivar las notificaciones.");
      }
    });
  };

  const test = async () => {
    startTransition(async () => {
      const r = await sendTestPushAction();
      if ("error" in r) toast.error(r.error);
      else toast.success("Push enviada — debería llegar en unos segundos");
    });
  };

  if (status === "checking") {
    return (
      <div
        className={`flex items-center gap-2 text-body-sm text-on-surface-variant ${className}`}
      >
        <Loader2 className="size-4 animate-spin" />
        Comprobando notificaciones…
      </div>
    );
  }

  if (status === "unsupported") {
    return (
      <p
        className={`text-body-sm text-on-surface-variant ${className}`}
      >
        Tu navegador no soporta notificaciones push.
      </p>
    );
  }

  // En la app nativa el registro lo hace Firebase al abrirla, no este control.
  // El botón sirve para reintentarlo y —sobre todo— para VER por qué falla: en
  // un teléfono nadie abre la consola, así que sin esto el error se perdía y
  // las notificaciones simplemente no llegaban sin explicación.
  if (status === "native") {
    return (
      <div className={className}>
        <p className="text-body-sm text-on-surface-variant mb-2">
          En la app, las notificaciones se activan desde los permisos del
          teléfono.
        </p>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            startTransition(async () => {
              const { initCapacitorPush } = await import("@/lib/capacitor/push");
              // forzar: los montajes automáticos no reintentan contra Firebase
              // en toda la sesión, justamente para no hacerse frenar. Este
              // toque es un pedido deliberado, así que sí vuelve a preguntar.
              const r = await initCapacitorPush({ forzar: true });
              if (r.ok) {
                setNativeError(null);
                toast.success("Dispositivo registrado. Probá el envío.");
                return;
              }
              setNativeError(motivoEnCastellano(r));
              toast.error("No se pudo activar");
            });
          }}
          className="bg-primary text-on-primary font-semibold px-4 py-2.5 rounded-full text-body-sm inline-flex items-center gap-2 disabled:opacity-60"
        >
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Bell className="size-4" />}
          Activar notificaciones
        </button>
        {/* El toast de arriba decía "Probá el envío" y no había con qué: el
            botón de probar sólo existía en la rama de push web. Registrar el
            dispositivo y que la notificación llegue son dos cosas distintas
            —en medio están la llave de APNs y el envío de Firebase— y sin esto
            no había forma de comprobar la segunda desde el teléfono. */}
        <button
          type="button"
          onClick={test}
          disabled={pending}
          className="ml-2 text-label-md font-semibold text-primary disabled:opacity-50"
        >
          Probar envío
        </button>
        {nativeError && (
          <p className="mt-2 text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {nativeError}
          </p>
        )}
      </div>
    );
  }

  if (status === "denied") {
    return (
      <p
        className={`text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 ${className}`}
      >
        Bloqueaste las notificaciones. Activalas desde la configuración del
        navegador para este sitio.
      </p>
    );
  }

  if (status === "on") {
    return (
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <span className="text-body-sm text-success font-semibold flex items-center gap-1.5">
          <Bell className="size-4" />
          {label} — activado
        </span>
        <button
          type="button"
          onClick={test}
          disabled={pending}
          className="text-label-md font-semibold text-primary disabled:opacity-50"
        >
          Probar
        </button>
        <button
          type="button"
          onClick={disable}
          disabled={pending}
          className="text-label-md font-semibold text-on-surface-variant disabled:opacity-50"
        >
          {pending ? "…" : "Desactivar"}
        </button>
        {endpoint ? null : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={enable}
      disabled={pending}
      className={`inline-flex items-center gap-2 bg-primary-container/30 text-on-primary-container font-semibold px-4 py-2 rounded-full text-body-sm disabled:opacity-60 ${className}`}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Bell className="size-4" />
      )}
      {label}
    </button>
  );
}
