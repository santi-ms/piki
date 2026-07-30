"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setBusinessStatusAction, setRiderStatusAction } from "./actions";
import { Loader2 } from "@/components/icons";
import type { Database } from "@/lib/supabase/types";

type BizStatus = Database["public"]["Enums"]["business_status"];
type RiderStatus = Database["public"]["Enums"]["rider_status"];

export function ApprovalRow({
  kind,
  id,
  onApprove,
  onReject,
  name,
}: {
  kind: "business" | "rider";
  id: string;
  onApprove: BizStatus | RiderStatus;
  onReject: BizStatus | RiderStatus;
  // Para nombrar a quién se está rechazando en la confirmación. Sin esto la
  // pregunta es "¿rechazar?" sin decir a quién, que es justo lo que no ayuda
  // cuando te equivocaste de fila.
  name?: string;
}) {
  const [pending, start] = useTransition();
  const [confirmando, setConfirmando] = useState(false);

  // Antes esto descartaba el valor de retorno: las acciones devuelven { error }
  // y nadie lo leía. En el camino feliz el spinner se apagaba y la fila seguía
  // ahí; en el camino de error, tampoco pasaba nada visible. El operador no
  // sabía si había aprobado o no, y volvía a clickear.
  const run = (status: BizStatus | RiderStatus, exito: string) => {
    start(async () => {
      const r =
        kind === "business"
          ? await setBusinessStatusAction(id, status as BizStatus)
          : await setRiderStatusAction(id, status as RiderStatus);
      if (r && "error" in r && r.error) {
        toast.error(r.error);
        return;
      }
      toast.success(exito);
      setConfirmando(false);
    });
  };

  // Rechazar dispara un mail al dueño real ("tu solicitud fue rechazada") y eso
  // no se deshace. Estaba a 8px de "Aprobar", del mismo tamaño y sin confirmar.
  if (confirmando) {
    return (
      <div className="flex items-center gap-2 bg-error-container rounded-full px-3 py-1.5 shrink-0">
        <span className="text-label-md text-on-error-container font-semibold">
          ¿Rechazar{name ? ` a ${name}` : ""}? Le llega un mail.
        </span>
        <button
          type="button"
          onClick={() => setConfirmando(false)}
          disabled={pending}
          className="text-label-md text-on-error-container/70 hover:text-on-error-container px-2 py-1 disabled:opacity-50"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={() => run(onReject, "Rechazado. Le avisamos por mail.")}
          disabled={pending}
          className="flex items-center gap-1 px-3 py-1 bg-error text-on-error rounded-full text-label-md font-bold disabled:opacity-60"
        >
          {pending && <Loader2 className="size-3.5 animate-spin" />}
          Confirmar
        </button>
      </div>
    );
  }

  return (
    <div className="flex gap-2 shrink-0">
      <button
        type="button"
        disabled={pending}
        onClick={() => setConfirmando(true)}
        className="px-4 py-2 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
      >
        Rechazar
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => run(onApprove, "Aprobado.")}
        className="px-4 py-2 rounded-full text-label-md font-bold bg-primary text-on-primary inline-flex items-center gap-1 hover:opacity-95 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />}
        Aprobar
      </button>
    </div>
  );
}
