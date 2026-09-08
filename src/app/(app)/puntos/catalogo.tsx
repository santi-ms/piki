"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Gift, Store, Bike } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import type { Premio } from "@/lib/puntos";
import { canjearPremioAction } from "./actions";

/**
 * El catálogo de premios.
 *
 * Filas y no una grilla de tarjetas iguales: lo que la persona compara es
 * "cuánto cuesta" contra "cuánto tengo", y eso se lee mejor en una columna
 * alineada que en un mosaico donde cada precio cae en un lugar distinto.
 *
 * El canje pide confirmación porque gasta puntos y no se puede deshacer. Es el
 * mismo patrón de dos pasos que usa sacar a alguien del equipo.
 */
export function Catalogo({
  premios,
  saldo,
  haySesion,
}: {
  premios: Premio[];
  saldo: number;
  haySesion: boolean;
}) {
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [canjeado, setCanjeado] = useState<Record<string, string>>({});
  const [pendiente, start] = useTransition();

  return (
    <ul className="divide-y divide-outline-variant/40">
      {premios.map((p) => {
        const alcanza = haySesion && saldo >= p.puntos;
        const faltan = p.puntos - saldo;
        const codigo = canjeado[p.id];

        return (
          <li key={p.id} className="py-4 first:pt-0 last:pb-0">
            <div className="flex items-start gap-3">
              <div
                className={
                  "size-10 shrink-0 rounded-full flex items-center justify-center " +
                  (alcanza
                    ? "bg-primary-container/40 text-primary"
                    : "bg-surface-container-low text-on-surface-variant")
                }
              >
                {p.tipo === "envio_gratis" ? (
                  <Bike className="size-5" />
                ) : (
                  <Gift className="size-5" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-body-md font-bold text-on-surface leading-snug">
                  {p.nombre}
                </p>
                {p.comercio_nombre ? (
                  <p className="text-label-md text-on-surface-variant mt-0.5 flex items-center gap-1">
                    <Store className="size-3.5 shrink-0" />
                    {p.comercio_nombre}
                  </p>
                ) : null}
                {p.descripcion ? (
                  <p className="text-body-sm text-on-surface-variant mt-1">
                    {p.descripcion}
                  </p>
                ) : null}
                {p.min_order_amount ? (
                  <p className="text-label-md text-on-surface-variant mt-1">
                    Desde {formatARS(Number(p.min_order_amount))} de pedido
                  </p>
                ) : null}
                {/* El stock sólo se nombra cuando de verdad aprieta: "quedan
                    12" no apura a nadie y ocupa una línea. */}
                {p.stock !== null && p.stock <= 5 ? (
                  <p className="text-label-md font-semibold text-tertiary mt-1">
                    {p.stock === 1 ? "Queda uno" : `Quedan ${p.stock}`}
                  </p>
                ) : null}
              </div>

              <div className="shrink-0 text-right">
                <p
                  className={
                    "text-body-md font-black tabular-nums " +
                    (alcanza ? "text-primary" : "text-on-surface-variant")
                  }
                >
                  {p.puntos}
                </p>
                <p className="text-label-md text-on-surface-variant -mt-0.5">
                  puntos
                </p>
              </div>
            </div>

            <div className="mt-3 pl-13">
              {codigo ? (
                <div className="rounded-xl bg-primary-container/25 border border-primary/30 px-3 py-2.5">
                  <p className="text-label-md text-on-surface-variant">
                    Ya es tuyo. Se aplica solo en el carrito.
                  </p>
                  <p className="text-body-md font-black tracking-wider text-primary mt-0.5">
                    {codigo}
                  </p>
                </div>
              ) : !haySesion ? (
                <p className="text-label-md text-on-surface-variant">
                  Iniciá sesión para canjear
                </p>
              ) : !alcanza ? (
                <p className="text-label-md text-on-surface-variant">
                  Te faltan{" "}
                  <span className="font-bold text-on-surface">{faltan}</span>{" "}
                  {faltan === 1 ? "punto" : "puntos"}
                </p>
              ) : confirmando === p.id ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() =>
                      start(async () => {
                        const r = await canjearPremioAction(p.id);
                        if ("error" in r) {
                          toast.error(r.error);
                          setConfirmando(null);
                          return;
                        }
                        setCanjeado((c) => ({ ...c, [p.id]: r.code }));
                        setConfirmando(null);
                        toast.success("Listo, el premio es tuyo");
                      })
                    }
                    className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-primary text-on-primary text-body-sm font-bold shadow-card disabled:opacity-50 transition-opacity"
                  >
                    <Check className="size-4" />
                    {pendiente ? "Canjeando…" : `Gastar ${p.puntos} puntos`}
                  </button>
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() => setConfirmando(null)}
                    className="min-h-11 px-4 rounded-full text-body-sm font-semibold text-on-surface-variant disabled:opacity-50"
                  >
                    Mejor no
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmando(p.id)}
                  className="inline-flex items-center min-h-11 px-5 rounded-full bg-surface-container-low border border-outline-variant text-body-sm font-bold text-on-surface hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors"
                >
                  Canjear
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
