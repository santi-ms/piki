"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  acceptOrderAction,
  rejectOrderAction,
  markReadyAction,
  requestRiderAction,
  markDeliveredAction,
} from "../actions";
import { Loader2 } from "@/components/icons";

const SUCCESS_LABEL: Record<string, string> = {
  accept: "Pedido aceptado",
  reject: "Pedido rechazado",
  ready: "Marcado como listo",
  rider: "Buscando rider",
  delivered: "Pedido entregado",
};

export function OwnerActions({
  slug,
  orderId,
  status,
  riderAssigned = false,
}: {
  slug: string;
  orderId: string;
  status: string;
  // True once a rider has claimed the order. Used to hide the manual
  // 'Pedir rider' button — the broadcast now happens automatically when
  // the comercio accepts.
  riderAssigned?: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    key: keyof typeof SUCCESS_LABEL,
  ) => {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if ("error" in r) {
        setError(r.error);
        toast.error(r.error);
      } else {
        toast.success(SUCCESS_LABEL[key]);
        router.refresh();
      }
    });
  };

  if (
    status === "delivered" ||
    status === "cancelled" ||
    status === "rejected_by_business"
  ) {
    return (
      <p className="text-body-sm text-on-surface-variant bg-surface-container rounded-xl px-4 py-3 mb-4">
        Este pedido ya está cerrado.
      </p>
    );
  }

  return (
    <section className="bg-primary-container/10 border border-primary/20 rounded-2xl p-4 mb-4">
      <p className="text-label-md text-on-surface-variant mb-2">Acciones</p>
      <div className="flex flex-wrap gap-2">
        {status === "pending_business" && (
          <>
            <Btn primary onClick={() => run(() => acceptOrderAction(slug, orderId), "accept")} pending={pending}>
              Aceptar
            </Btn>
            <Btn
              ghost
              onClick={() => setShowReject((s) => !s)}
              pending={false}
            >
              Rechazar
            </Btn>
          </>
        )}
        {status === "preparing" && (
          <Btn primary onClick={() => run(() => markReadyAction(slug, orderId), "ready")} pending={pending}>
            Marcar como listo
          </Btn>
        )}
        {status === "ready_for_pickup" && riderAssigned && (
          <p className="text-body-sm text-on-surface-variant">
            Esperando que el rider retire el pedido. Te avisamos en cuanto
            esté en camino.
          </p>
        )}
        {status === "ready_for_pickup" && !riderAssigned && (
          <>
            <p className="text-body-sm text-on-surface-variant w-full mb-1">
              Buscando un rider. Si tarda más de lo normal, podés forzar el
              llamado.
            </p>
            <Btn
              primary
              onClick={() => run(() => requestRiderAction(slug, orderId), "rider")}
              pending={pending}
            >
              Volver a llamar a un rider
            </Btn>
            <Btn
              ghost
              onClick={() => run(() => markDeliveredAction(slug, orderId), "delivered")}
              pending={pending}
            >
              Marcar entregado
            </Btn>
          </>
        )}
        {(status === "awaiting_rider" ||
          status === "picked_up" ||
          status === "in_transit") && (
          <Btn primary onClick={() => run(() => markDeliveredAction(slug, orderId), "delivered")} pending={pending}>
            Marcar entregado
          </Btn>
        )}
      </div>

      {showReject && (
        <div className="mt-3 space-y-2">
          <textarea
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Motivo del rechazo (opcional)"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
          />
          <div className="flex gap-2 justify-end">
            <Btn ghost onClick={() => setShowReject(false)} pending={false}>
              Cancelar
            </Btn>
            <Btn
              danger
              onClick={() =>
                run(
                  () => rejectOrderAction(slug, orderId, reason || undefined),
                  "reject",
                )
              }
              pending={pending}
            >
              Confirmar rechazo
            </Btn>
          </div>
        </div>
      )}

      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-3">
          {error}
        </p>
      )}
    </section>
  );
}

function Btn({
  children,
  onClick,
  pending,
  primary,
  ghost,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending: boolean;
  primary?: boolean;
  ghost?: boolean;
  danger?: boolean;
}) {
  const cls = primary
    ? "bg-primary text-on-primary"
    : danger
    ? "bg-error text-on-error"
    : ghost
    ? "bg-surface-container text-on-surface-variant"
    : "bg-surface-container-high text-on-surface";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={`${cls} font-semibold px-4 py-2 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
