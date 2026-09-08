"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, Trash2, Gift, Bike } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import {
  crearPremioAction,
  togglePremioAction,
  borrarPremioAction,
} from "./actions";

export type PremioFila = {
  id: string;
  nombre: string;
  descripcion: string | null;
  puntos: number;
  tipo: "descuento" | "envio_gratis";
  valor: number | null;
  min_order_amount: number | null;
  stock: number | null;
  is_active: boolean;
  canjeados: number;
};

/**
 * Los premios que el comercio ofrece a cambio de puntos.
 *
 * La pantalla dice en la cara quién paga el premio. No es un detalle legal:
 * el comercio que carga "hamburguesa gratis" creyendo que lo paga Piki lo
 * descubre cuando llega el pedido, y ahí ya es un problema entre personas.
 */
export function Premios({
  slug,
  premios,
  puntosPorPedidoPromedio,
}: {
  slug: string;
  premios: PremioFila[];
  /** Puntos que deja un pedido promedio, para dimensionar el costo. */
  puntosPorPedidoPromedio: number;
}) {
  const [abierto, setAbierto] = useState(false);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [pendiente, start] = useTransition();

  const [tipo, setTipo] = useState<"descuento" | "envio_gratis">("descuento");
  const [nombre, setNombre] = useState("");
  const [puntos, setPuntos] = useState("");
  const [valor, setValor] = useState("");
  const [minimo, setMinimo] = useState("");
  const [stock, setStock] = useState("");

  function limpiar() {
    setNombre("");
    setPuntos("");
    setValor("");
    setMinimo("");
    setStock("");
    setTipo("descuento");
    setAbierto(false);
  }

  const pedidos = puntos
    ? Math.ceil(Number(puntos) / Math.max(1, puntosPorPedidoPromedio))
    : 0;

  return (
    <section className="bg-surface-container-lowest rounded-2xl shadow-card p-5">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h2 className="text-headline-md font-bold text-on-surface">
          Premios por puntos
        </h2>
        {!abierto && (
          <button
            type="button"
            onClick={() => setAbierto(true)}
            className="inline-flex items-center gap-1.5 min-h-11 px-4 rounded-full bg-primary text-on-primary text-body-sm font-bold shadow-card shrink-0"
          >
            <Plus className="size-4" />
            Nuevo
          </button>
        )}
      </div>
      <p className="text-body-sm text-on-surface-variant">
        Tus clientes juntan puntos con cada pedido. Acá elegís qué pueden
        llevarse con ellos.{" "}
        <strong className="text-on-surface">El premio lo pagás vos</strong>: se
        descuenta del pedido igual que una promoción tuya.
      </p>

      {abierto && (
        <form
          className="mt-4 rounded-xl border border-outline-variant/60 p-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await crearPremioAction(slug, {
                nombre,
                puntos: Number(puntos),
                tipo,
                valor: tipo === "descuento" ? Number(valor) : null,
                minOrderAmount: minimo ? Number(minimo) : null,
                stock: stock ? Number(stock) : null,
              });
              if ("error" in r) {
                toast.error(r.error);
                return;
              }
              limpiar();
              toast.success("Premio cargado");
            });
          }}
        >
          <div>
            <label
              htmlFor="premio-nombre"
              className="block text-label-md font-semibold text-on-surface mb-1"
            >
              Qué se lleva
            </label>
            <input
              id="premio-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              maxLength={60}
              required
              placeholder="Una porción de pizza gratis"
              className="w-full min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-offset-0 focus:outline-primary"
            />
            <p className="text-label-md text-on-surface-variant mt-1">
              Es lo que ve el cliente. Escribilo como se lo dirías en el
              mostrador.
            </p>
          </div>

          <fieldset>
            <legend className="text-label-md font-semibold text-on-surface mb-1">
              Cómo se aplica
            </legend>
            <div className="flex gap-2">
              {(
                [
                  ["descuento", "Descuento en plata"],
                  ["envio_gratis", "Envío gratis"],
                ] as const
              ).map(([v, label]) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setTipo(v)}
                  aria-pressed={tipo === v}
                  className={
                    "flex-1 min-h-11 px-3 rounded-xl text-body-sm font-semibold border transition-colors " +
                    (tipo === v
                      ? "bg-primary-container/40 border-primary text-on-surface"
                      : "bg-surface-container-low border-outline-variant text-on-surface-variant")
                  }
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>

          {tipo === "descuento" && (
            <div>
              <label
                htmlFor="premio-valor"
                className="block text-label-md font-semibold text-on-surface mb-1"
              >
                De cuánto es el descuento
              </label>
              <input
                id="premio-valor"
                type="number"
                inputMode="numeric"
                min={1}
                max={50000}
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                required
                placeholder="3000"
                className="w-full min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface focus:outline-2 focus:outline-primary"
              />
              <p className="text-label-md text-on-surface-variant mt-1">
                Poné lo que te cuesta a vos. Si regalás una pizza de $6.000,
                poné 6000.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="premio-puntos"
                className="block text-label-md font-semibold text-on-surface mb-1"
              >
                Cuántos puntos cuesta
              </label>
              <input
                id="premio-puntos"
                type="number"
                inputMode="numeric"
                min={1}
                value={puntos}
                onChange={(e) => setPuntos(e.target.value)}
                required
                placeholder="400"
                className="w-full min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface focus:outline-2 focus:outline-primary"
              />
            </div>
            <div>
              <label
                htmlFor="premio-stock"
                className="block text-label-md font-semibold text-on-surface mb-1"
              >
                Cuántos hay
              </label>
              <input
                id="premio-stock"
                type="number"
                inputMode="numeric"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="Sin límite"
                className="w-full min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-primary"
              />
            </div>
          </div>

          {/* Traduce los puntos a pedidos: "400 puntos" no le dice nada a
              nadie, "unos 3 pedidos" sí. */}
          {pedidos > 0 && (
            <p className="text-body-sm text-on-surface-variant">
              Con ese precio, un cliente lo alcanza en{" "}
              <strong className="text-on-surface">
                {pedidos === 1 ? "un pedido" : `unos ${pedidos} pedidos`}
              </strong>
              .
            </p>
          )}

          <div>
            <label
              htmlFor="premio-minimo"
              className="block text-label-md font-semibold text-on-surface mb-1"
            >
              Pedido mínimo para usarlo (opcional)
            </label>
            <input
              id="premio-minimo"
              type="number"
              inputMode="numeric"
              min={0}
              value={minimo}
              onChange={(e) => setMinimo(e.target.value)}
              placeholder="Sin mínimo"
              className="w-full min-h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-2 focus:outline-primary"
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={pendiente}
              className="min-h-11 px-5 rounded-full bg-primary text-on-primary text-body-sm font-bold shadow-card disabled:opacity-50"
            >
              {pendiente ? "Guardando…" : "Cargar premio"}
            </button>
            <button
              type="button"
              onClick={limpiar}
              disabled={pendiente}
              className="min-h-11 px-4 rounded-full text-body-sm font-semibold text-on-surface-variant disabled:opacity-50"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {premios.length === 0 ? (
        !abierto && (
          <p className="text-body-sm text-on-surface-variant mt-4 rounded-xl bg-surface-container-low px-4 py-3">
            Todavía no cargaste ninguno. Mientras tanto tus clientes siguen
            juntando puntos, pero no tienen nada tuyo para canjear.
          </p>
        )
      ) : (
        <ul className="mt-4 divide-y divide-outline-variant/40">
          {premios.map((p) => (
            <li key={p.id} className="py-3 flex items-start gap-3">
              <div
                className={
                  "size-9 shrink-0 rounded-full flex items-center justify-center " +
                  (p.is_active
                    ? "bg-primary-container/40 text-primary"
                    : "bg-surface-container-low text-on-surface-variant")
                }
              >
                {p.tipo === "envio_gratis" ? (
                  <Bike className="size-4" />
                ) : (
                  <Gift className="size-4" />
                )}
              </div>

              <div className="min-w-0 flex-1">
                <p
                  className={
                    "text-body-md font-bold leading-snug " +
                    (p.is_active
                      ? "text-on-surface"
                      : "text-on-surface-variant line-through")
                  }
                >
                  {p.nombre}
                </p>
                <p className="text-label-md text-on-surface-variant mt-0.5">
                  {p.puntos} puntos
                  {p.tipo === "descuento" && p.valor
                    ? ` · te cuesta ${formatARS(Number(p.valor))}`
                    : ""}
                  {p.stock !== null ? ` · quedan ${p.stock}` : ""}
                  {p.canjeados > 0
                    ? ` · canjeado ${p.canjeados} ${p.canjeados === 1 ? "vez" : "veces"}`
                    : ""}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={pendiente}
                  onClick={() =>
                    start(async () => {
                      const r = await togglePremioAction(
                        slug,
                        p.id,
                        !p.is_active,
                      );
                      if ("error" in r) toast.error(r.error);
                    })
                  }
                  className="min-h-11 px-3 rounded-full text-label-md font-bold text-on-surface-variant hover:bg-surface-container-low disabled:opacity-50"
                >
                  {p.is_active ? "Apagar" : "Prender"}
                </button>
                {confirmando === p.id ? (
                  <button
                    type="button"
                    disabled={pendiente}
                    onClick={() =>
                      start(async () => {
                        const r = await borrarPremioAction(slug, p.id);
                        setConfirmando(null);
                        if ("error" in r) toast.error(r.error);
                        else toast.success("Premio borrado");
                      })
                    }
                    className="min-h-11 px-3 rounded-full bg-error text-on-error text-label-md font-bold disabled:opacity-50"
                  >
                    Borrar
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmando(p.id)}
                    aria-label={`Borrar ${p.nombre}`}
                    className="size-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                  >
                    <Trash2 className="size-4" />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
