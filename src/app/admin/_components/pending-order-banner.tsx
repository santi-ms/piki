"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AlertCircle, Check, Loader2, X } from "@/components/icons";
import { acceptOrderAction, rejectOrderAction } from "../actions";
import { formatDateTimeAR } from "@/lib/utils";

// Pedidos pending_business get auto-cancelled by pg_cron after 15 minutes
// (see migration 55). Mirror that window here so the comercio can see how
// much time is left to accept before the system cancels on their behalf.
const AUTO_CANCEL_MINUTES = 15;
const URGENT_THRESHOLD_SECONDS = 120;

// El motivo del rechazo ahora se le muestra al cliente en su pantalla del
// pedido. Estos atajos existen para que el motivo esté escrito en un toque:
// un rechazo sin explicación es el peor momento de la experiencia.
const REJECT_PRESETS = [
  "Nos quedamos sin stock de un producto del pedido",
  "Estamos con la cocina al límite en este momento",
  "Ya cerramos por hoy",
  "No llegamos a preparar el pedido a tiempo",
] as const;

function format(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PendingOrderBanner({
  slug,
  orderId,
  createdAt,
  paymentStatus,
  isScheduled = false,
  scheduledFor = null,
}: {
  slug: string;
  orderId: string;
  createdAt: string;
  // Se mantiene en las props porque el texto del banner cambia según el
  // método de pago, pero YA NO decide si se muestra el countdown: ver abajo.
  paymentStatus: string;
  // Los pedidos programados quedan en pending_business hasta scheduled_for y
  // se cancelan recién ahí (no a los 15 min de created_at), así que el
  // countdown de 15 min no aplica y mostrarlo asusta al comercio sin motivo.
  isScheduled?: boolean;
  scheduledFor?: string | null;
}) {
  // El countdown corre para TODO pedido no programado, pagado o no.
  //
  // Antes esto excluía los pagados, citando la migración 60 que efectivamente
  // los eximía del auto-cancel. Pero la migración 90 movió el barrido a Node
  // justamente para poder reembolsar, y ahí la exclusión se cayó: hoy
  // stale-sweep cancela por status='pending_business' + created_at, sin mirar
  // payment_status. O sea que al comercio se le escondía el reloj justo en los
  // pedidos que sí se le iban a cancelar solos.
  const autoCancels = !isScheduled;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");

  const deadline = new Date(createdAt).getTime() + AUTO_CANCEL_MINUTES * 60_000;
  // Inicializamos en 0 para que el SSR y la primera hidratación matcheen
  // (sin Date.now() en server). El useEffect setea el now real en el
  // cliente y el render baja al countdown de verdad.
  const [now, setNow] = useState<number>(0);

  useEffect(() => {
    // El primer valor va en un microtask y no derecho en el cuerpo del efecto:
    // un setState sincrónico ahí dispara un render en cascada, y este banner
    // se re-renderiza una vez por segundo. En pantalla no se nota la
    // diferencia —el microtask corre antes del siguiente frame—, así que el
    // reloj arranca igual de rápido. Mismo criterio que CuentaRegresiva.
    queueMicrotask(() => setNow(Date.now()));
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  const remaining = now === 0 ? AUTO_CANCEL_MINUTES * 60_000 : deadline - now;
  const urgent = autoCancels && remaining < URGENT_THRESHOLD_SECONDS * 1000 && remaining > 0;
  const expired = autoCancels && now !== 0 && remaining <= 0;

  const wrapperCls = expired
    ? "bg-error text-on-error"
    : "bg-primary text-on-primary";

  const accept = () => {
    startTransition(async () => {
      const r = await acceptOrderAction(slug, orderId);
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success("Pedido aceptado");
        router.refresh();
      }
    });
  };

  const reject = () => {
    // Obligatorio: el motivo es lo único que el cliente va a leer para
    // entender por qué se quedó sin su pedido. Con los atajos de arriba es
    // un toque, así que no es fricción real.
    if (!reason.trim()) {
      toast.error("Elegí o escribí un motivo — el cliente lo va a ver.");
      return;
    }
    startTransition(async () => {
      const r = await rejectOrderAction(slug, orderId, reason.trim());
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success("Pedido rechazado");
        setShowReject(false);
        router.refresh();
      }
    });
  };

  return (
    <section
      className={`sticky top-2 z-20 ${wrapperCls} rounded-2xl p-5 mb-6 shadow-card`}
    >
      <div className="flex items-start gap-4 mb-4">
        <AlertCircle className="size-8 shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          {expired ? (
            <p className="text-headline-md font-bold leading-tight">
              Este pedido se va a cancelar en breve
            </p>
          ) : autoCancels ? (
            <>
              <p className="text-headline-md font-bold leading-tight">
                Tenés un pedido nuevo
              </p>
              <p className="text-body-md leading-tight mt-1">
                Confirmalo en{" "}
                <span className="font-bold tabular-nums text-2xl">
                  {format(remaining)}
                </span>
                {urgent ? " · ¡apurate!" : ""}
              </p>
            </>
          ) : isScheduled ? (
            <>
              <p className="text-headline-md font-bold leading-tight">
                Pedido programado
              </p>
              <p className="text-body-md leading-tight mt-1">
                {scheduledFor
                  ? `Para ${formatDateTimeAR(scheduledFor, {
                      dateStyle: "short",
                      timeStyle: "short",
                    })} — confirmalo cuando puedas.`
                  : "Confirmalo cuando puedas."}
              </p>
            </>
          ) : (
            <>
              <p className="text-headline-md font-bold leading-tight">
                Tenés un pedido nuevo
              </p>
              <p className="text-body-md leading-tight mt-1">
                Ya está pagado — confirmalo cuanto antes.
              </p>
            </>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={accept}
          disabled={pending}
          className="flex-1 min-w-[140px] bg-surface-container-lowest text-success font-bold px-6 py-3 rounded-full text-body-md flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {pending ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Check className="size-5" />
          )}
          Aceptar
        </button>
        <button
          type="button"
          onClick={() => setShowReject((s) => !s)}
          disabled={pending}
          className="flex-1 min-w-[140px] bg-transparent text-on-primary border-2 border-on-primary/70 font-bold px-6 py-3 rounded-full text-body-md flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <X className="size-5" />
          Rechazar
        </button>
      </div>

      {/* Las capas se OSCURECEN en vez de aclarar. Sobre el naranja del banner,
          una capa blanca lo llevaba a #CA511A y el texto encima quedaba en
          3,55:1 — y ésta es la pantalla que se usa apurado y muchas veces al
          sol, que es justo donde 3,5:1 desaparece. Con negro: 6,4:1 el panel y
          8,6:1 los chips de motivo. */}
      {showReject && (
        <div className="mt-3 bg-black/12 rounded-xl p-3 space-y-2">
          <p className="text-body-sm font-semibold">
            ¿Por qué no lo podés tomar?
          </p>
          <p className="text-label-md opacity-90">
            El cliente va a ver este motivo en su pedido.
          </p>
          <div className="flex flex-wrap gap-2">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                disabled={pending}
                className={`min-h-11 px-3 rounded-full text-body-sm font-semibold text-left disabled:opacity-60 ${
                  reason === preset
                    ? "bg-surface-container-lowest text-on-surface"
                    : "bg-black/20 text-on-primary"
                }`}
              >
                {preset}
              </button>
            ))}
          </div>
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="O escribí el motivo con tus palabras"
            className="w-full bg-surface-container-lowest text-on-surface border border-outline-variant/60 focus:outline-none focus:border-primary rounded-xl px-3 py-2 text-body-md resize-none placeholder:text-on-surface-variant"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowReject(false)}
              disabled={pending}
              className="min-h-11 px-4 rounded-full text-body-sm font-semibold bg-black/20 text-on-primary"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={reject}
              disabled={pending}
              className="bg-error text-on-error px-4 py-2 rounded-full text-body-sm font-semibold flex items-center gap-2 disabled:opacity-60"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Confirmar rechazo
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
