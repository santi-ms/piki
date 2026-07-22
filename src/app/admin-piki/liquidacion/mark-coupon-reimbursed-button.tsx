"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { markCouponReimbursedAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function MarkCouponReimbursedButton({ businessId }: { businessId: string }) {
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
        Marcar pagado
      </button>
    );
  }

  const mark = () => {
    startTransition(async () => {
      const r = await markCouponReimbursedAction(businessId);
      if (r && "error" in r) {
        toast.error(r.error);
        setConfirming(false);
      } else {
        toast.success("Reintegro marcado como pagado");
        router.refresh();
      }
    });
  };

  return (
    <span className="flex items-center gap-2 whitespace-nowrap">
      <button
        type="button"
        onClick={mark}
        disabled={pending}
        className="text-label-md font-bold text-success flex items-center gap-1 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />}
        Confirmar
      </button>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        className="text-label-md text-on-surface-variant"
      >
        Cancelar
      </button>
    </span>
  );
}
