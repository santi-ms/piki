"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { deleteBusinessAction } from "../../actions";
import { Loader2 } from "@/components/icons";

export function DeleteBusinessButton({
  businessId,
  businessName,
}: {
  businessId: string;
  businessName: string;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();

  const handleDelete = () => {
    start(async () => {
      const r = await deleteBusinessAction(businessId);
      if (r && "error" in r) {
        toast.error(r.error);
        setConfirming(false);
      } else {
        toast.success("Comercio eliminado");
        router.push("/admin-piki");
      }
    });
  };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="px-4 py-2 rounded-full text-label-md font-semibold border border-error/40 text-error hover:bg-error/10 transition-colors"
      >
        Eliminar comercio
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2 bg-error-container rounded-full px-3 py-1.5">
      <span className="text-label-md text-on-error-container font-semibold">
        ¿Eliminar &ldquo;{businessName}&rdquo;?
      </span>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        disabled={pending}
        className="text-label-md text-on-error-container/70 hover:text-on-error-container px-2 py-1 disabled:opacity-50"
      >
        Cancelar
      </button>
      <button
        type="button"
        onClick={handleDelete}
        disabled={pending}
        className="flex items-center gap-1 px-3 py-1 bg-error text-on-error rounded-full text-label-md font-bold disabled:opacity-60"
      >
        {pending && <Loader2 className="size-3.5 animate-spin" />}
        Confirmar
      </button>
    </div>
  );
}
