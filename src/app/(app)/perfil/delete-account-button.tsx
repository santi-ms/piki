"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "@/components/icons";
import { requestAccountDeletionAction } from "./actions";
import { formatDateAR } from "@/lib/utils";

export function DeleteAccountButton({
  requestedAt,
}: {
  requestedAt: string | null;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [requested, setRequested] = useState(requestedAt);
  const [pending, startTransition] = useTransition();

  if (requested) {
    return (
      <p className="text-body-sm text-on-surface-variant bg-surface-container rounded-2xl px-4 py-3.5 text-center">
        Solicitaste eliminar tu cuenta el{" "}
        {formatDateAR(requested)}. Te contactamos para
        completar el proceso.
      </p>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        className="w-full flex items-center justify-center gap-2 text-body-sm font-semibold text-error py-3"
      >
        <Trash2 className="size-4" />
        Eliminar mi cuenta
      </button>

      {confirmOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={() => setConfirmOpen(false)}
        >
          <div
            className="bg-surface-container-lowest rounded-3xl shadow-floating w-full max-w-sm p-6 animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="size-12 rounded-full bg-error-container flex items-center justify-center mx-auto mb-4">
              <Trash2 className="size-6 text-on-error-container" />
            </div>
            <h2 className="text-headline-md font-bold text-center mb-1">
              ¿Eliminar tu cuenta?
            </h2>
            <p className="text-body-sm text-on-surface-variant text-center mb-6">
              Vamos a procesar el borrado de tu cuenta y tus datos personales
              en los próximos días. Si tenés pedidos o saldos en curso, te
              contactamos antes de completarlo.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="flex-1 py-3.5 rounded-full text-body-md font-semibold bg-surface-container text-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  startTransition(async () => {
                    const r = await requestAccountDeletionAction();
                    if ("error" in r) {
                      toast.error(r.error);
                      return;
                    }
                    setRequested(r.requestedAt);
                    setConfirmOpen(false);
                    toast.success("Solicitud enviada.");
                  });
                }}
                className="flex-1 py-3.5 rounded-full text-body-md font-bold bg-error text-on-error disabled:opacity-60"
              >
                {pending ? "Enviando…" : "Eliminar cuenta"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
