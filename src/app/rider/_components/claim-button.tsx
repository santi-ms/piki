"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { claimOrderAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function ClaimButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const claim = () => {
    setError(null);
    startTransition(async () => {
      const r = await claimOrderAction(orderId);
      if (r && "error" in r) {
        const msg = r.error ?? "No se pudo tomar.";
        setError(msg);
        toast.error(msg);
      } else {
        toast.success("Pedido tomado");
        router.push(`/rider/${orderId}`);
      }
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={claim}
        disabled={pending}
        className="w-full bg-primary text-on-primary font-bold py-2.5 rounded-full text-body-md flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Tomar pedido
      </button>
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-2">
          {error}
        </p>
      )}
    </>
  );
}
