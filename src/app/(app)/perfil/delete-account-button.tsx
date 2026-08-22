"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Trash2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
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
        Solicitaste eliminar tu cuenta el {formatDateAR(requested)}. Te
        contactamos para completar el proceso.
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

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        label="¿Eliminar tu cuenta?"
        // El contenido va centrado con su ícono y los dos caminos son botones
        // grandes: una X arriba sería una tercera salida sin necesidad.
        showClose={false}
        footer={
          <div className="flex gap-3">
            <Button
              variant="secondary"
              size="lg"
              className="flex-1"
              onClick={() => setConfirmOpen(false)}
            >
              Cancelar
            </Button>
            <Button
              variant="danger"
              size="lg"
              className="flex-1"
              loading={pending}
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
            >
              {pending ? "Enviando…" : "Eliminar cuenta"}
            </Button>
          </div>
        }
      >
        <div className="size-12 rounded-full bg-error-container flex items-center justify-center mx-auto mb-4">
          <Trash2 className="size-6 text-on-error-container" />
        </div>
        <h2 className="text-headline-md font-bold text-center mb-1">
          ¿Eliminar tu cuenta?
        </h2>
        <p className="text-body-sm text-on-surface-variant text-center">
          Vamos a procesar el borrado de tu cuenta y tus datos personales en los
          próximos días. Si tenés pedidos o saldos en curso, te contactamos
          antes de completarlo.
        </p>
      </Modal>
    </>
  );
}
