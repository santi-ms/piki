"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, X } from "@/components/icons";
import {
  crearCodigoEquipoAction,
  sacarDelEquipoAction,
  anularCodigoAction,
} from "./actions";

type Miembro = { id: string; role: "owner" | "staff"; nombre: string };
type Codigo = { id: string; code: string; vence: string };

export function EquipoManager({
  slug,
  miembros,
  codigos,
}: {
  slug: string;
  miembros: Miembro[];
  codigos: Codigo[];
}) {
  const [pendiente, start] = useTransition();
  // El código recién generado se muestra grande: es el momento en que el dueño
  // lo va a copiar para pegarlo en WhatsApp.
  const [reciente, setReciente] = useState<string | null>(null);
  // Confirmación en dos pasos para sacar a alguien, igual que en el resto del
  // panel: un toque no puede dejar a un empleado afuera en medio del servicio.
  const [porSacar, setPorSacar] = useState<string | null>(null);

  const generar = () =>
    start(async () => {
      const r = await crearCodigoEquipoAction(slug);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      setReciente(r.code);
      toast.success("Código generado");
    });

  const copiar = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success("Código copiado");
    } catch {
      // Sin permiso de portapapeles el código igual está a la vista.
      toast.message(`Copialo a mano: ${code}`);
    }
  };

  const sacar = (id: string) =>
    start(async () => {
      const r = await sacarDelEquipoAction(slug, id);
      setPorSacar(null);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Lo sacamos del equipo");
    });

  const anular = (id: string) =>
    start(async () => {
      const r = await anularCodigoAction(slug, id);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Código anulado");
    });

  return (
    <div className="space-y-6">
      {/* ── Quiénes están ── */}
      {miembros.length > 0 && (
        <section>
          <h2 className="text-body-md font-bold mb-3">En el local</h2>
          <ul className="space-y-2">
            {miembros.map((m) => (
              <li
                key={m.id}
                className="bg-surface-container-lowest rounded-2xl px-4 py-3 shadow-card flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-body-md font-semibold truncate">
                    {m.nombre}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    {m.role === "owner"
                      ? "Dueño · puede todo"
                      : "Empleado · sólo pedidos"}
                  </p>
                </div>

                {m.role === "staff" &&
                  (porSacar === m.id ? (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => sacar(m.id)}
                        disabled={pendiente}
                        className="bg-error text-on-error font-semibold px-4 py-3 rounded-full text-label-md disabled:opacity-50"
                      >
                        Sacar
                      </button>
                      <button
                        type="button"
                        onClick={() => setPorSacar(null)}
                        className="text-label-md font-semibold text-on-surface-variant px-3 py-3"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setPorSacar(m.id)}
                      aria-label={`Sacar a ${m.nombre} del equipo`}
                      className="shrink-0 text-label-md font-semibold text-on-surface-variant px-4 py-3 -mr-2"
                    >
                      Sacar
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* ── Generar ── */}
      <section>
        <h2 className="text-body-md font-bold mb-1">Sumar a alguien</h2>
        <p className="text-body-sm text-on-surface-variant mb-3">
          Generá un código y pasáselo. Tiene que bajarse Piki, entrar con su
          cuenta y escribirlo en Perfil.
        </p>

        {reciente && (
          <div className="bg-primary-container/25 border border-primary/30 rounded-2xl p-4 mb-3 text-center">
            <p className="text-label-md text-on-surface-variant mb-1">
              Pasale este código
            </p>
            <p className="text-headline-lg font-black tracking-[0.2em] text-primary">
              {reciente}
            </p>
            <button
              type="button"
              onClick={() => copiar(reciente)}
              className="mt-3 inline-flex items-center bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm"
            >
              Copiar
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={generar}
          disabled={pendiente}
          className="inline-flex items-center gap-2 bg-primary text-on-primary font-semibold px-5 py-3 rounded-full text-body-sm disabled:opacity-50"
        >
          <Plus className="size-4" />
          {pendiente ? "Generando…" : "Generar código"}
        </button>
      </section>

      {/* ── Códigos sin usar ── */}
      {codigos.length > 0 && (
        <section>
          <h2 className="text-body-md font-bold mb-1">Códigos sin usar</h2>
          <p className="text-body-sm text-on-surface-variant mb-3">
            Cada uno sirve para una sola persona y vence a los 7 días.
          </p>
          <ul className="space-y-2">
            {codigos.map((c) => (
              <li
                key={c.id}
                className="bg-surface-container-lowest rounded-2xl px-4 py-3 shadow-card flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-body-md font-bold tracking-[0.15em]">
                    {c.code}
                  </p>
                  <p className="text-label-md text-on-surface-variant">
                    Vence el{" "}
                    {new Date(c.vence).toLocaleDateString("es-AR", {
                      day: "numeric",
                      month: "long",
                      timeZone: "America/Argentina/Buenos_Aires",
                    })}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => copiar(c.code)}
                    className="text-label-md font-semibold text-primary px-4 py-3"
                  >
                    Copiar
                  </button>
                  <button
                    type="button"
                    onClick={() => anular(c.id)}
                    disabled={pendiente}
                    aria-label={`Anular el código ${c.code}`}
                    className="text-on-surface-variant px-3 py-3 disabled:opacity-50"
                  >
                    <X className="size-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
