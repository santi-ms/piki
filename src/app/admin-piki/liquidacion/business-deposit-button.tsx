"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { registerBusinessDepositAction } from "../actions";
import { formatARS } from "@/lib/utils";

function localNowForInput(): string {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// Registro manual de una transferencia del comercio. Arranca con el saldo
// pendiente precargado porque el caso normal es que salden todo junto.
export function BusinessDepositButton({
  businessId,
  businessName,
  balance,
}: {
  businessId: string;
  businessName: string;
  balance: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(() =>
    balance > 0 ? String(Math.round(balance)) : "",
  );
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(localNowForInput);
  const [pending, startTransition] = useTransition();

  const submit = () => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Ingresá un monto positivo.");
      return;
    }
    startTransition(async () => {
      const r = await registerBusinessDepositAction({
        businessId,
        amount: value,
        paidAt: new Date(paidAt).toISOString(),
        reference: reference.trim() || undefined,
      });
      if (r && "error" in r) {
        toast.error(r.error ?? "No pudimos registrar el depósito.");
        return;
      }
      toast.success(`Depósito de ${formatARS(value)} registrado.`);
      setOpen(false);
      setReference("");
      router.refresh();
    });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-label-md font-semibold text-primary whitespace-nowrap px-2 py-2"
      >
        Registrar depósito
      </button>
    );
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/40 flex items-center justify-center p-4">
      <div className="bg-surface-container-lowest rounded-2xl shadow-card max-w-sm w-full p-5">
        <p className="text-body-md font-bold mb-1">Depósito de {businessName}</p>
        <p className="text-body-sm text-on-surface-variant mb-4">
          Saldo pendiente: {formatARS(Math.max(0, balance))}
        </p>

        <label className="block mb-3">
          <span className="text-label-md text-on-surface-variant">Monto (ARS)</span>
          <input
            type="number"
            inputMode="numeric"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md mt-1"
          />
        </label>

        <label className="block mb-3">
          <span className="text-label-md text-on-surface-variant">Fecha del pago</span>
          <input
            type="datetime-local"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md mt-1"
          />
        </label>

        <label className="block mb-4">
          <span className="text-label-md text-on-surface-variant">
            Referencia (opcional)
          </span>
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Nº de transferencia, alias…"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md mt-1"
          />
        </label>

        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={pending}
            className="px-4 py-2 rounded-full text-body-sm font-semibold bg-surface-container text-on-surface-variant disabled:opacity-60"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className="bg-primary text-on-primary px-4 py-2 rounded-full text-body-sm font-bold flex items-center gap-2 disabled:opacity-60"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Registrar
          </button>
        </div>
      </div>
    </div>
  );
}
