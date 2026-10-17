"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { toggleOpenAction } from "../actions";
import { Loader2 } from "@/components/icons";

export function ToggleOpen({
  slug,
  businessId,
  isOpen,
}: {
  slug: string;
  businessId: string;
  isOpen: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const onClick = () => {
    startTransition(async () => {
      const next = !isOpen;
      try {
        const r = await toggleOpenAction(slug, businessId, next);
        if ("error" in r) {
          toast.error(r.error);
          return;
        }
        if (!next) {
          toast.success("Tu comercio está cerrado");
        } else if (r.abierto) {
          toast.success("Tu comercio ya está abierto");
        } else if (r.cierreNocturno) {
          toast.warning("Piki no toma pedidos de 00:30 a 9:00", {
            description: "No hay repartidores en ese horario. Desde las 9 vas a poder recibir pedidos.",
            duration: 9000,
          });
        } else {
          // Abrir no siempre abre: si el horario cargado no cubre este momento,
          // el comercio sigue cerrado para los clientes. Decirlo, y decir dónde
          // se arregla.
          toast.warning("Seguís cerrado: tu horario de hoy no cubre este momento", {
            description: "Cambialo en Comercio → Horarios de atención.",
            duration: 9000,
          });
        }
        router.refresh();
      } catch {
        toast.error("No pudimos conectar. No se pudo cambiar el estado.");
      }
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={isOpen}
      className={`w-full sm:w-auto group flex items-center gap-4 rounded-2xl shadow-card px-5 py-4 transition-colors ${
        isOpen
          ? "bg-success-container border border-outline-variant/60"
          : "bg-error-container border border-outline-variant/60"
      } disabled:opacity-60`}
    >
      <span
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
          isOpen ? "bg-success" : "bg-error"
        }`}
        aria-hidden
      >
        <span
          className={`inline-block size-6 rounded-full bg-surface-container-lowest shadow transform transition-transform ${
            isOpen ? "translate-x-7" : "translate-x-1"
          }`}
        />
      </span>
      <span className="flex-1 text-left min-w-0">
        <span
          className={`block text-body-md font-bold ${
            isOpen ? "text-on-success-container" : "text-on-error-container"
          }`}
        >
          {isOpen ? "Abierto · recibís pedidos" : "Cerrado · sin pedidos"}
        </span>
        <span className="block text-label-md text-on-surface-variant">
          {isOpen
            ? "Tocá para pausar nuevos pedidos."
            : "Tocá para empezar a recibir pedidos."}
        </span>
      </span>
      {pending ? (
        <Loader2 className="size-5 animate-spin text-on-surface-variant" />
      ) : null}
    </button>
  );
}
