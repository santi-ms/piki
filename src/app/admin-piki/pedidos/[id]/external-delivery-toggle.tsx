"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  setExternalDeliveryAction,
  adminMarkExternalPickedUpAction,
} from "../../actions";
import { Loader2, Bike } from "@/components/icons";

// Estados en los que el pedido todavía está en el local y por lo tanto se
// puede marcar que el repartidor lo retiró. Son los mismos que acepta
// business_mark_external_picked_up.
const EN_EL_LOCAL = ["preparing", "ready_for_pickup", "awaiting_rider"];

type Props = {
  orderId: string;
  status: string;
  initialExternal: boolean;
  initialName: string | null;
  initialPhone: string | null;
  initialNote: string | null;
  initialCost: number | null;
};

export function ExternalDeliveryToggle({
  orderId,
  status,
  initialExternal,
  initialName,
  initialPhone,
  initialNote,
  initialCost,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [external, setExternal] = useState(initialExternal);
  const [name, setName] = useState(initialName ?? "");
  const [phone, setPhone] = useState(initialPhone ?? "");
  const [note, setNote] = useState(initialNote ?? "");
  const [cost, setCost] = useState(initialCost != null ? String(initialCost) : "");
  const [confirmarQuitar, setConfirmarQuitar] = useState(false);

  const save = (nextExternal: boolean) => {
    const parsedCost = cost.trim() ? Number(cost.replace(",", ".")) : null;
    if (parsedCost != null && Number.isNaN(parsedCost)) {
      toast.error("El costo tiene que ser un número.");
      return;
    }
    startTransition(async () => {
      const r = await setExternalDeliveryAction(orderId, {
        external: nextExternal,
        name: name || undefined,
        phone: phone || undefined,
        note: note || undefined,
        cost: parsedCost,
      });
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(
        nextExternal ? "Repartidor externo asignado" : "Repartidor externo quitado",
      );
      setExternal(nextExternal);
      setConfirmarQuitar(false);
      router.refresh();
    });
  };

  const marcarRetirado = () => {
    startTransition(async () => {
      const r = await adminMarkExternalPickedUpAction(orderId);
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Retiró el pedido — el cliente ya lo ve en camino");
      router.refresh();
    });
  };

  if (!external) {
    return (
      <button
        type="button"
        onClick={() => save(true)}
        disabled={pending}
        className="mt-3 inline-flex items-center gap-1.5 bg-surface-container-high text-on-surface font-semibold px-4 min-h-[44px] rounded-full text-body-sm disabled:opacity-60"
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Bike className="size-4" />
        )}
        Asignar repartidor externo
      </button>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-tertiary/40 bg-tertiary-container/20 p-3 space-y-2">
      <p className="text-label-md font-bold text-on-tertiary-container flex items-center gap-1.5">
        <Bike className="size-4" /> Repartidor externo (lo conseguiste vos)
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Nombre</span>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej: Marcos"
            className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Teléfono</span>
          <input
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Ej: 3755 123456"
            className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Costo que le pagás
        </span>
        <input
          type="text"
          inputMode="decimal"
          value={cost}
          onChange={(e) => setCost(e.target.value)}
          placeholder="Ej: 2500"
          className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
        />
        {/* El costo entra en la cuenta del comercio: si queda vacío, el saldo lo
            trata como cero y el comercio queda debiendo el envío entero (ver
            migración 107). Se puede corregir después y el saldo se recalcula. */}
        <span className="text-label-md text-on-surface-variant mt-1 block">
          Sin este dato, la liquidación del comercio sale mal. Se puede corregir
          después.
        </span>
      </label>

      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Nota (opcional)
        </span>
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Ej: Moto-mensajería López"
          className="mt-1 w-full bg-surface-container-lowest border border-outline-variant/60 focus:border-primary focus:outline-none rounded-lg px-3 py-2 text-body-sm"
        />
      </label>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => save(true)}
          disabled={pending}
          className="bg-primary text-on-primary font-semibold px-4 min-h-[44px] rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Guardar
        </button>

        {phone.trim() && (
          <a
            href={`tel:${phone.replace(/\s/g, "")}`}
            className="bg-surface-container-high text-on-surface font-semibold px-4 min-h-[44px] rounded-full text-body-sm inline-flex items-center"
          >
            Llamar
          </a>
        )}

        {EN_EL_LOCAL.includes(status) && (
          <button
            type="button"
            onClick={marcarRetirado}
            disabled={pending}
            className="bg-tertiary text-on-tertiary font-semibold px-4 min-h-[44px] rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
          >
            {pending && <Loader2 className="size-4 animate-spin" />}
            Retiró el pedido
          </button>
        )}
      </div>

      {/* Quitar el repartidor borra nombre, teléfono, costo y nota. Con el costo
          ya cargado eso descuadra la liquidación, así que va en dos pasos. */}
      <div className="pt-1">
        {confirmarQuitar ? (
          <span className="inline-flex items-center gap-2 text-label-md">
            <span className="text-on-surface-variant">
              Se borran los datos del repartidor.
            </span>
            <button
              type="button"
              onClick={() => save(false)}
              disabled={pending}
              className="font-bold text-error disabled:opacity-60"
            >
              Quitar igual
            </button>
            <button
              type="button"
              onClick={() => setConfirmarQuitar(false)}
              disabled={pending}
              className="text-on-surface-variant disabled:opacity-60"
            >
              Cancelar
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmarQuitar(true)}
            disabled={pending}
            className="text-label-md text-on-surface-variant font-semibold disabled:opacity-60"
          >
            Quitar repartidor externo
          </button>
        )}
      </div>
    </div>
  );
}
