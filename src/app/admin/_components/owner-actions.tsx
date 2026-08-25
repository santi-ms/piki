"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  markReadyAction,
  markDeliveredAction,
  extendPrepTimeAction,
} from "../actions";
import { Clock } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ExternalRiderActions } from "./external-rider-actions";

const SIN_RED =
  "No pudimos conectar. La acción NO se aplicó — probá de nuevo.";

const SUCCESS_LABEL: Record<string, string> = {
  ready: "Marcado como listo",
  delivered: "Pedido entregado",
};

const PREP_EXTENSION_OPTIONS = [5, 10, 15] as const;
type PrepExtension = (typeof PREP_EXTENSION_OPTIONS)[number];

export function OwnerActions({
  slug,
  orderId,
  status,
  riderAssigned = false,
  isExternal = false,
  externalBy = null,
  externalCost = null,
  externalName = null,
}: {
  slug: string;
  orderId: string;
  status: string;
  // True once a rider has claimed the order. Used to hide the manual
  // 'Pedir rider' button — the broadcast now happens automatically when
  // the comercio accepts.
  riderAssigned?: boolean;
  // True cuando el comercio despachó el pedido con su propio repartidor: el
  // pedido salió del pool de Piki y el comercio maneja el resto del recorrido.
  isExternal?: boolean;
  externalBy?: string | null;
  externalCost?: number | null;
  externalName?: string | null;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [extraMinutes, setExtraMinutes] = useState<PrepExtension>(10);
  // "Marcar entregado" cierra la cuenta del pedido y no tiene vuelta atrás: en
  // efectivo además da la plata por cobrada. Pide un segundo toque, como
  // rechazar.
  const [confirmandoEntrega, setConfirmandoEntrega] = useState(false);

  const run = (
    fn: () => Promise<{ ok: true } | { error: string }>,
    key: keyof typeof SUCCESS_LABEL,
  ) => {
    setError(null);
    startTransition(async () => {
      try {
        const r = await fn();
        if ("error" in r) {
          setError(r.error);
          toast.error(r.error);
        } else {
          toast.success(SUCCESS_LABEL[key]);
          router.refresh();
        }
      } catch {
        // Si la llamada nunca llega al servidor (sin señal) no vuelve ningún
        // error: sin esto el botón dejaba de girar y no pasaba nada más, y el
        // comercio daba la acción por hecha.
        setError(SIN_RED);
        toast.error(SIN_RED);
      }
    });
  };

  const extendPrep = (mins: PrepExtension) => {
    setError(null);
    startTransition(async () => {
      try {
        const r = await extendPrepTimeAction(slug, orderId, mins);
        if ("error" in r) {
          setError(r.error);
          toast.error(r.error);
        } else {
          toast.success(`Avisamos al cliente: ${mins} min más`);
          router.refresh();
        }
      } catch {
        setError(SIN_RED);
        toast.error(SIN_RED);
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

  // Pending acceptance is owned by <PendingOrderBanner>, which shows the
  // accept/reject CTAs together with the auto-cancel countdown.
  if (status === "pending_business") return null;

  return (
    <section className="bg-primary-container/10 border border-primary/20 rounded-2xl p-4 mb-4">
      <p className="text-label-md text-on-surface-variant mb-2">Acciones</p>
      <div className="flex flex-wrap gap-2">
        {status === "preparing" && (
          <>
            <Btn primary onClick={() => run(() => markReadyAction(slug, orderId), "ready")} pending={pending}>
              Marcar como listo
            </Btn>
            <div className="w-full mt-2 bg-surface-container-lowest rounded-xl p-3 border border-outline-variant/60">
              <p className="text-label-md text-on-surface-variant mb-2 flex items-center gap-1.5">
                <Clock className="size-4" />
                Vas a tardar más de lo previsto
              </p>
              <div className="flex flex-wrap gap-2 items-center">
                {PREP_EXTENSION_OPTIONS.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setExtraMinutes(opt)}
                    disabled={pending}
                    className={`px-3 py-1.5 rounded-full text-body-sm font-semibold ${
                      extraMinutes === opt
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container text-on-surface-variant"
                    } disabled:opacity-60`}
                  >
                    +{opt} min
                  </button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => extendPrep(extraMinutes)}
                  loading={pending}
                  // text-body-sm porque los chips "+N min" de al lado siguen
                  // escritos a mano en 14px: sin esto la medida sm los deja en
                  // 12 y el botón que manda queda más chico que sus opciones.
                  className="ml-auto bg-tertiary-container text-on-tertiary-container text-body-sm"
                >
                  Avisar al cliente
                </Button>
              </div>
            </div>
          </>
        )}
        {status === "ready_for_pickup" && riderAssigned && (
          <p className="text-body-sm text-on-surface-variant">
            Esperando que el rider retire el pedido. Te avisamos en cuanto
            esté en camino.
          </p>
        )}
        {status === "ready_for_pickup" && !riderAssigned && !isExternal && (
          <p className="text-body-sm text-on-surface-variant w-full mb-1">
            Buscando un rider — los pedidos se broadcastean automáticamente. Si
            no aparece ninguno, podés mandar tu propio repartidor.
          </p>
        )}
        {(status === "awaiting_rider" ||
          status === "picked_up" ||
          status === "in_transit") &&
          riderAssigned && (
            <p className="text-body-sm text-on-surface-variant">
              El rider ya tiene el pedido en camino — él lo marca como
              entregado al llegar.
            </p>
          )}

        {/* Repartidor propio: asignar, marcar que salió, o devolverlo al pool. */}
        <ExternalRiderActions
          slug={slug}
          orderId={orderId}
          status={status}
          riderAssigned={riderAssigned}
          isExternal={isExternal}
          externalBy={externalBy}
          externalCost={externalCost}
          externalName={externalName}
        />

        {/* Cerrar a mano. Con repartidor propio es el paso final normal; sin
            rider asignado sigue siendo la salida de emergencia de siempre. */}
        {!riderAssigned &&
          !(isExternal && externalBy !== "business") &&
          (isExternal ||
            status === "ready_for_pickup" ||
            status === "awaiting_rider" ||
            status === "picked_up" ||
            status === "in_transit") && (
            <Btn
              primary={confirmandoEntrega || isExternal}
              ghost={!confirmandoEntrega && !isExternal}
              onClick={() =>
                confirmandoEntrega
                  ? run(() => markDeliveredAction(slug, orderId), "delivered")
                  : setConfirmandoEntrega(true)
              }
              pending={pending}
            >
              {confirmandoEntrega ? "¿Ya se lo entregaste?" : "Marcar entregado"}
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
  danger,
  large,
}: {
  children: React.ReactNode;
  onClick: () => void;
  pending: boolean;
  primary?: boolean;
  ghost?: boolean;
  danger?: boolean;
  large?: boolean;
}) {
  // El botón de Piki no tiene variante tonal —fondo del contenedor, texto
  // apagado—, que es lo que eran acá `ghost` y el neutro. Se arma sobre el
  // ghost, que ya trae la geometría y el mínimo táctil, cambiándole el fondo.
  const tonal = primary || danger
    ? undefined
    : ghost
    ? "bg-surface-container"
    : "bg-surface-container-high text-on-surface";
  return (
    <Button
      type="button"
      variant={primary ? "primary" : danger ? "danger" : "ghost"}
      size={large ? "lg" : "md"}
      onClick={onClick}
      loading={pending}
      className={tonal}
    >
      {children}
    </Button>
  );
}
