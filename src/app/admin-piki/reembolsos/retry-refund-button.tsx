"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { retryRefundAction } from "../actions";
import { Loader2 } from "@/components/icons";

// Reintenta el reembolso contra Mercado Pago sin salir del panel. No pide
// confirmación: es idempotente del lado de MP (clave por pedido y collector),
// así que apretarlo de más no puede devolver la plata dos veces.
export function RetryRefundButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const retry = () => {
    startTransition(async () => {
      const r = await retryRefundAction(orderId);
      if ("error" in r) {
        // El motivo puede ser largo (viene de MP): que no se corte a los 4s.
        toast.error(r.error, { duration: 10000 });
        router.refresh();
        return;
      }
      toast.success(r.message);
      router.refresh();
    });
  };

  return (
    <button
      type="button"
      onClick={retry}
      disabled={pending}
      className="text-label-md font-bold text-primary flex items-center gap-1 whitespace-nowrap disabled:opacity-60"
    >
      {pending && <Loader2 className="size-3.5 animate-spin" />}
      {pending ? "Reintentando…" : "Reintentar reembolso"}
    </button>
  );
}
