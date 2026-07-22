"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { setExternalDeliveryAction } from "../../actions";
import { Loader2, Bike } from "@/components/icons";

type Props = {
  orderId: string;
  initialExternal: boolean;
  initialNote: string | null;
  initialCost: number | null;
};

export function ExternalDeliveryToggle({
  orderId,
  initialExternal,
  initialNote,
  initialCost,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [external, setExternal] = useState(initialExternal);
  const [note, setNote] = useState(initialNote ?? "");
  const [cost, setCost] = useState(initialCost != null ? String(initialCost) : "");

  const save = (nextExternal: boolean) => {
    startTransition(async () => {
      const parsedCost = cost.trim() ? Number(cost.replace(",", ".")) : null;
      const r = await setExternalDeliveryAction(orderId, {
        external: nextExternal,
        note: note || undefined,
        cost: parsedCost != null && !Number.isNaN(parsedCost) ? parsedCost : null,
      });
      if (r && "error" in r) {
        toast.error(r.error);
      } else {
        toast.success(
          nextExternal ? "Marcado como rider tercerizado" : "Marca quitada",
        );
        setExternal(nextExternal);
        router.refresh();
      }
    });
  };

  if (!external) {
    return (
      <button
        type="button"
        onClick={() => save(true)}
        disabled={pending}
        className="mt-3 inline-flex items-center gap-1.5 bg-surface-container-high text-on-surface font-semibold px-3 py-1.5 rounded-full text-label-md disabled:opacity-60"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Bike className="size-4" />}
        Marcar rider tercerizado
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-tertiary/40 bg-tertiary-container/20 p-3 space-y-2">
      <p className="text-label-md font-bold text-on-tertiary-container flex items-center gap-1.5">
        <Bike className="size-4" /> Entregado por servicio externo
      </p>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">Servicio / nota (opcional)</span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ej: Moto-mensajería López"
          className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
        />
      </label>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">Costo que pagaste (opcional)</span>
        <input
          type="text"
          inputMode="decimal"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Ej: 2500"
          className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
        />
      </label>
      <div className="flex items-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => save(true)}
          disabled={pending}
          className="bg-primary text-on-primary font-semibold px-4 py-1.5 rounded-full text-label-md flex items-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Guardar
        </button>
        <button
          type="button"
          onClick={() => save(false)}
          disabled={pending}
          className="text-label-md text-on-surface-variant font-semibold disabled:opacity-60"
        >
          Quitar marca
        </button>
      </div>
    </div>
  );
}
