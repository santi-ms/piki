"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { resolveRefundFailureAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function ResolveRefundButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="text-label-md font-semibold text-primary whitespace-nowrap"
      >
        Marcar resuelto
      </button>
    );
  }

  const resolve = () => {
    startTransition(async () => {
      const r = await resolveRefundFailureAction(orderId);
      if (r && "error" in r) {
        toast.error(r.error);
        setConfirming(false);
      } else {
        toast.success("Marcado como reembolsado");
        router.refresh();
      }
    });
  };

  return (
    <div className="flex items-center gap-2 whitespace-nowrap">
      <span className="text-label-md text-on-surface-variant">¿Ya lo reembolsaste a mano?</span>
      <button
        type="button"
        onClick={resolve}
        disabled={pending}
        className="text-label-md font-bold text-success flex items-center gap-1 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />}
        Sí, confirmar
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        className="text-label-md text-on-surface-variant"
      >
        Cancelar
      </button>
    </div>
  );
}
