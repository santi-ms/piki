"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  markPickedUpAction,
  markInTransitAction,
  markRiderDeliveredAction,
  markArrivedAtBusinessAction,
  returnOrderAction,
} from "../actions";
import { Loader2 } from "@/components/icons";

export function RiderActions({
  orderId,
  status,
  arrivedAt,
}: {
  orderId: string;
  status: string;
  arrivedAt: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showReturn, setShowReturn] = useState(false);
  const [reason, setReason] = useState("");
  const [confirmarEntrega, setConfirmarEntrega] = useState(false);

  if (status === "delivered" || status === "cancelled") {
    return (
      <p className="text-body-sm text-on-surface-variant bg-surface-container rounded-xl px-4 py-3 mb-4">
        Esta entrega ya está cerrada.
      </p>
    );
  }

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    successMsg: string,
    onSuccess?: () => void,
  ) => {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success(successMsg);
        if (onSuccess) onSuccess();
        else router.refresh();
      }
    });
  };

  const preAtBusiness =
    status === "preparing" ||
    status === "awaiting_rider" ||
    status === "ready_for_pickup";
  const canReturn = preAtBusiness;
  const canMarkArrived = preAtBusiness && arrivedAt === null;

  return (
    <section className="bg-primary-container/10 border border-primary/20 rounded-2xl p-4 mb-4">
      <p className="text-label-md text-on-surface-variant mb-2">Próximo paso</p>
      <div className="flex flex-wrap gap-2">
        {canMarkArrived && (
          <Btn
            primary
            onClick={() =>
              run(
                () => markArrivedAtBusinessAction(orderId),
                "Llegada avisada al comercio",
              )
            }
            pending={pending}
          >
            Llegué al comercio
          </Btn>
        )}
        {preAtBusiness && arrivedAt !== null && status !== "ready_for_pickup" && (
          <p className="text-body-sm text-on-surface-variant">
            Ya avisaste que llegaste. Esperá a que el comercio marque el pedido como listo.
          </p>
        )}
        {status === "ready_for_pickup" && (
          <Btn
            primary
            onClick={() =>
              run(() => markPickedUpAction(orderId), "Pedido retirado")
            }
            pending={pending}
          >
            Retiré el pedido
          </Btn>
        )}
        {status === "picked_up" && (
          <Btn
            primary
            onClick={() =>
              run(() => markInTransitAction(orderId), "En camino a entregar")
            }
            pending={pending}
          >
            Salgo a entregar
          </Btn>
        )}
      </div>

      {/* El paso final va separado del resto y pide confirmación.
          Antes compartía la misma fila `gap-2` que "Salgo a entregar": dos
          botones de 36px a 8px de distancia, uno reversible y el otro no. Marcar
          entregado dispara el aviso al cliente, cierra el pedido y acredita el
          envío — no hay pantalla en la app para revertirlo, hay que llamar a
          soporte con el casco puesto. */}
      {(status === "picked_up" || status === "in_transit") && (
        <div className="mt-5 pt-4 border-t border-primary/20">
          {confirmarEntrega ? (
            <div className="space-y-2">
              <p className="text-body-sm font-bold">
                ¿Ya se lo diste en la mano al cliente?
              </p>
              <p className="text-body-sm text-on-surface-variant">
                Esto cierra el pedido y no se puede deshacer desde la app.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    run(
                      () => markRiderDeliveredAction(orderId),
                      "¡Entrega marcada como completada!",
                    )
                  }
                  className="bg-primary text-on-primary font-semibold px-5 min-h-[48px] rounded-full text-body-md inline-flex items-center gap-2 disabled:opacity-60"
                >
                  {pending && <Loader2 className="size-4 animate-spin" />}
                  Sí, ya la entregué
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => setConfirmarEntrega(false)}
                  className="bg-surface-container text-on-surface-variant font-semibold px-5 min-h-[48px] rounded-full text-body-md disabled:opacity-60"
                >
                  Todavía no
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirmarEntrega(true)}
              className="w-full bg-primary text-on-primary font-semibold min-h-[56px] rounded-full text-body-md flex items-center justify-center gap-2 disabled:opacity-60"
            >
              Marcar entregado
            </button>
          )}
        </div>
      )}
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-3">
          {error}
        </p>
      )}

      {canReturn && (
        <div className="mt-4 pt-3 border-t border-outline-variant/40">
          {!showReturn ? (
            <button
              type="button"
              onClick={() => setShowReturn(true)}
              className="text-label-md text-on-surface-variant underline underline-offset-2"
            >
              Devolver este pedido
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-body-sm">
                ¿Seguro? El pedido vuelve al pool y notificamos al comercio.
              </p>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Motivo (opcional)"
                rows={2}
                className="w-full bg-surface-container-low rounded-lg px-3 py-2 text-body-sm border border-outline-variant/60 focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowReturn(false);
                    setReason("");
                  }}
                  disabled={pending}
                  className="px-3 py-1.5 rounded-full text-body-sm font-semibold bg-surface-container-high"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    run(
                      () => returnOrderAction(orderId, reason.trim() || undefined),
                      "Pedido devuelto",
                      () => router.push("/rider"),
                    )
                  }
                  disabled={pending}
                  className="px-3 py-1.5 rounded-full text-body-sm font-semibold bg-error text-on-error flex items-center gap-2 disabled:opacity-60"
                >
                  {pending && <Loader2 className="size-4 animate-spin" />}
                  Confirmar devolución
                </button>
              </div>
            </div>
          )}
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
  ghost,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending: boolean;
  primary?: boolean;
  ghost?: boolean;
}) {
  const cls = primary
    ? "bg-primary text-on-primary"
    : ghost
    ? "bg-surface-container text-on-surface-variant"
    : "bg-surface-container-high text-on-surface";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      className={`${cls} font-semibold px-5 min-h-[48px] rounded-full text-body-md flex items-center justify-center gap-2 disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
