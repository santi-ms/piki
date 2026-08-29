"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronRight } from "@/components/icons";
import { canjearCodigoEquipoAction } from "./actions";

/**
 * Donde alguien que trabaja en un local pega el código que le pasó el dueño.
 *
 * Va en Perfil y no en una pantalla propia porque el empleado llega acá como
 * cliente —se bajó Piki, se registró— y no tiene ningún panel todavía. Poner
 * la puerta detrás de un link que no existe para él sería esconderla.
 *
 * Arranca plegado: son 27 comercios y la enorme mayoría de la gente que abre
 * Perfil no trabaja en ninguno.
 */
export function CodigoEquipo() {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [code, setCode] = useState("");
  const [pendiente, start] = useTransition();

  const enviar = () =>
    start(async () => {
      const r = await canjearCodigoEquipoAction(code);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(`Ya sos parte de ${r.nombre}`);
      setCode("");
      setAbierto(false);
      router.push("/admin");
    });

  if (!abierto) {
    return (
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="w-full flex items-center justify-between gap-3 bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card mb-4 text-left"
      >
        <span>
          <span className="block text-body-md font-bold text-on-surface">
            Trabajás en un comercio
          </span>
          <span className="block text-label-md text-on-surface-variant">
            Si te pasaron un código, escribilo acá
          </span>
        </span>
        <ChevronRight className="size-4 text-on-surface-variant shrink-0" />
      </button>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl px-5 py-4 shadow-card mb-4">
      <p className="text-body-md font-bold text-on-surface mb-1">
        Código del comercio
      </p>
      <p className="text-label-md text-on-surface-variant mb-3">
        Son 6 caracteres. Te lo tiene que dar el dueño del local.
      </p>
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          onKeyDown={(e) => {
            if (e.key === "Enter" && code.trim().length >= 6) enviar();
          }}
          maxLength={6}
          autoCapitalize="characters"
          autoComplete="off"
          spellCheck={false}
          placeholder="ABC123"
          aria-label="Código del comercio"
          className="flex-1 min-w-0 bg-surface-container rounded-xl px-4 py-3 text-body-md font-bold tracking-[0.2em] text-center uppercase"
        />
        <button
          type="button"
          onClick={enviar}
          disabled={pendiente || code.trim().length < 6}
          className="shrink-0 bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm disabled:opacity-50"
        >
          {pendiente ? "…" : "Entrar"}
        </button>
      </div>
      <button
        type="button"
        onClick={() => setAbierto(false)}
        className="mt-3 text-label-md font-semibold text-on-surface-variant py-2"
      >
        Cancelar
      </button>
    </div>
  );
}
