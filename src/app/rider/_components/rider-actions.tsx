"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  markPickedUpAction,
  markInTransitAction,
  markRiderDeliveredAction,
} from "../actions";
import { Loader2 } from "@/components/icons";

export function RiderActions({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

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
        router.refresh();
      }
    });
  };

  return (
    <section className="bg-primary-container/10 border border-primary/20 rounded-2xl p-4 mb-4">
      <p className="text-label-md text-on-surface-variant mb-2">Próximo paso</p>
      <div className="flex flex-wrap gap-2">
        {(status === "preparing" || status === "awaiting_rider") && (
          <p className="text-body-sm text-on-surface-variant">
            Andá al comercio. Cuando esté listo, vas a poder marcar
            &ldquo;Retiré el pedido&rdquo;.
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
        {(status === "picked_up" || status === "in_transit") && (
          <Btn
            primary={status === "in_transit"}
            ghost={status === "picked_up"}
            onClick={() =>
              run(
                () => markRiderDeliveredAction(orderId),
                "¡Entrega marcada como completada!",
              )
            }
            pending={pending}
          >
            Marcar entregado
          </Btn>
        )}
      </div>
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
      className={`${cls} font-semibold px-4 py-2 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60`}
    >
      {pending && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
