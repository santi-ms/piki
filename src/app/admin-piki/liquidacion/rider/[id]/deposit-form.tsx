"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { registerDepositAction } from "./actions";

export function DepositForm({ riderId }: { riderId: string }) {
  const router = useRouter();
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [paidAt, setPaidAt] = useState(() => {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const submit = () => {
    setError(null);
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      setError("Ingresá un monto positivo.");
      return;
    }
    startTransition(async () => {
      const r = await registerDepositAction({
        riderId,
        amount: value,
        paidAt: new Date(paidAt).toISOString(),
        reference: reference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "No pudimos registrar el depósito.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success(`Depósito de ${value} registrado.`);
      setAmount("");
      setReference("");
      setNotes("");
      router.refresh();
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Monto (ARS) *
          </span>
          <input
            type="number"
            inputMode="numeric"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="2500"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Fecha y hora del pago
          </span>
          <input
            type="datetime-local"
            value={paidAt}
            onChange={(e) => setPaidAt(e.target.value)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </label>
      </div>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Referencia (CBU, número de transferencia, etc.)
        </span>
        <input
          type="text"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="Trf 0023445 / Efectivo"
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </label>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Notas (opcional)
        </span>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          placeholder="Cualquier aclaración interna"
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
        />
      </label>
      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={pending}
        className="bg-primary text-on-primary font-bold px-5 py-3 rounded-full flex items-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Registrar depósito
      </button>
    </div>
  );
}
