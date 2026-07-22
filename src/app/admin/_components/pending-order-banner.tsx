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
  // Los pedidos ya pagados (Mercado Pago) están excluidos del auto-cancel
  // por pg_cron (ver migración 60) para no retener plata del cliente en
  // silencio — mostrarles el countdown de cancelación es engañoso.
  paymentStatus: string;
  // Los pedidos programados quedan en pending_business hasta scheduled_for y
  // se cancelan recién ahí (no a los 15 min de created_at), así que el
  // countdown de 15 min no aplica y mostrarlo asusta al comercio sin motivo.
  isScheduled?: boolean;
  scheduledFor?: string | null;
}) {
  // Solo corre el countdown de 15 min para pedidos no pagados y no programados.
  const autoCancels = paymentStatus !== "paid" && !isScheduled;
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
    setNow(Date.now());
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
    startTransition(async () => {
      const r = await rejectOrderAction(slug, orderId, reason || undefined);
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

      {showReject && (
        <div className="mt-3 bg-white/10 rounded-xl p-3 space-y-2">
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Motivo del rechazo (opcional)"
            className="w-full bg-surface-container-lowest text-on-surface border border-outline-variant/40 focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none placeholder:text-on-surface-variant"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowReject(false)}
              disabled={pending}
              className="px-4 py-2 rounded-full text-body-sm font-semibold bg-white/15 text-on-primary"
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
