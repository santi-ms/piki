"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, X, Loader2 } from "@/components/icons";
import {
  adminAcceptOrderAction,
  adminRejectOrderAction,
  adminMarkReadyAction,
  adminMarkDeliveredAction,
} from "../../actions";

const CLOSED = new Set(["delivered", "cancelled", "rejected_by_business"]);

// Mismos atajos que ve el comercio en su panel: el motivo llega al cliente,
// así que tiene que estar escrito en un toque y en su idioma.
const REJECT_PRESETS = [
  "Nos quedamos sin stock de un producto del pedido",
  "Estamos con la cocina al límite en este momento",
  "Ya cerramos por hoy",
  "No llegamos a preparar el pedido a tiempo",
] as const;

// Controles para gestionar un pedido POR EL COMERCIO desde el panel de Piki,
// cuando el comercio no está atendiendo su panel. Espeja el flujo del comercio
// (aceptar/rechazar → listo → entregado). Los pasos de rider los maneja el
// rider; si no hay rider, se puede marcar entregado directo.
export function AdminOrderActions({
  orderId,
  status,
  hasRider,
}: {
  orderId: string;
  status: string;
  hasRider: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [showReject, setShowReject] = useState(false);
  const [reason, setReason] = useState("");

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    okMsg: string,
  ) => {
    start(async () => {
      const r = await fn();
      if ("error" in r) {
        toast.error(r.error);
      } else {
        toast.success(okMsg);
        setShowReject(false);
        router.refresh();
      }
    });
  };

  if (CLOSED.has(status)) return null;

  return (
    <section className="bg-primary-container/10 border border-primary/20 rounded-2xl p-5">
      <h2 className="text-headline-md font-semibold">Gestionar por el comercio</h2>
      <p className="text-body-sm text-on-surface-variant mb-3">
        Usá esto solo si el comercio no está atendiendo su panel.
      </p>

      <div className="flex flex-wrap gap-2">
        {status === "pending_payment" && (
          <p className="text-body-sm text-on-surface-variant">
            Esperando el pago del cliente (Mercado Pago).
          </p>
        )}

        {status === "pending_business" && (
          <>
            <Btn
              primary
              pending={pending}
              onClick={() =>
                run(() => adminAcceptOrderAction(orderId), "Pedido aceptado")
              }
            >
              <Check className="size-4" />
              Aceptar
            </Btn>
            <Btn danger pending={pending} onClick={() => setShowReject((s) => !s)}>
              <X className="size-4" />
              Rechazar
            </Btn>
          </>
        )}

        {status === "preparing" && (
          <Btn
            primary
            pending={pending}
            onClick={() =>
              run(() => adminMarkReadyAction(orderId), "Marcado como listo")
            }
          >
            Marcar como listo
          </Btn>
        )}

        {(status === "ready_for_pickup" ||
          status === "awaiting_rider" ||
          status === "picked_up" ||
          status === "in_transit") &&
          (hasRider ? (
            <p className="text-body-sm text-on-surface-variant">
              El rider tiene el pedido en camino — él lo marca como entregado al
              llegar.
            </p>
          ) : (
            <Btn
              primary
              pending={pending}
              onClick={() =>
                run(() => adminMarkDeliveredAction(orderId), "Pedido entregado")
              }
            >
              Marcar entregado
            </Btn>
          ))}
      </div>

      {showReject && (
        <div className="mt-3 space-y-2">
          <p className="text-label-md text-on-surface-variant">
            El motivo se le muestra al cliente en su pantalla del pedido.
          </p>
          <div className="flex flex-wrap gap-2">
            {REJECT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setReason(preset)}
                disabled={pending}
                className={`px-3 py-2 rounded-full text-body-sm font-semibold text-left disabled:opacity-60 ${
                  reason === preset
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container text-on-surface-variant"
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
            className="w-full bg-surface-container-lowest border border-outline-variant/40 focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setShowReject(false)}
              disabled={pending}
              className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                if (!reason.trim()) {
                  toast.error("Elegí o escribí un motivo — el cliente lo ve.");
                  return;
                }
                run(
                  () => adminRejectOrderAction(orderId, reason.trim()),
                  "Pedido rechazado",
                );
              }}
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

function Btn({
  children,
  onClick,
  pending,
  primary,
  danger,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending: boolean;
  primary?: boolean;
  danger?: boolean;
}) {
  const cls = primary
    ? "bg-primary text-on-primary"
    : danger
      ? "bg-error text-on-error"
      : "bg-surface-container-high text-on-surface";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={`${cls} px-4 py-2 text-body-sm font-semibold rounded-full flex items-center gap-2 disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
