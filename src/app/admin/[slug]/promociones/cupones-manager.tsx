"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Plus, TicketPercent, Trash2, Pencil } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { formatARS } from "@/lib/utils";
import {
  guardarCuponAction,
  borrarCuponAction,
  type CuponInput,
} from "./actions";

export type CuponDelComercio = {
  id: string;
  code: string;
  description: string | null;
  type: "percentage" | "fixed_amount" | "free_delivery";
  value: number;
  min_order_amount: number | null;
  max_uses: number | null;
  max_uses_per_user: number | null;
  uses_count: number;
  valid_until: string | null;
  is_active: boolean;
};

const CAMPO =
  "w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md";

/**
 * Un código que no choque con el de otro comercio.
 *
 * El código es único en todo Piki, así que si 25 locales escriben "PROMO10"
 * gana el primero y los demás se comen un error. Proponerle uno con su nombre
 * adentro evita la colisión sin tener que explicarle nada.
 */
function sugerirCodigo(nombre: string, valor: number): string {
  const base = nombre
    .toUpperCase()
    .normalize("NFD")
    // Los acentos separados por NFD: "MAÑANA" -> "MANANA" en vez de "MAANA".
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
  const n = Number.isFinite(valor) && valor > 0 ? Math.round(valor) : "";
  return `${base}${n}`.slice(0, 24);
}

function describir(c: CuponDelComercio): string {
  if (c.type === "percentage") return `${c.value}% de descuento`;
  if (c.type === "fixed_amount") return `${formatARS(c.value)} de descuento`;
  return "Envío gratis";
}

export function CuponesManager({
  slug,
  businessId,
  nombreComercio,
  cupones,
}: {
  slug: string;
  businessId: string;
  nombreComercio: string;
  cupones: CuponDelComercio[];
}) {
  const [editando, setEditando] = useState<CuponDelComercio | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [guardando, empezarGuardado] = useTransition();

  const abrirNuevo = () => {
    setEditando(null);
    setAbierto(true);
  };
  const abrirEdicion = (c: CuponDelComercio) => {
    setEditando(c);
    setAbierto(true);
  };

  const guardar = (input: CuponInput) => {
    empezarGuardado(async () => {
      const r = await guardarCuponAction(slug, businessId, input);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(input.id ? "Promoción guardada" : "Promoción creada");
      setAbierto(false);
    });
  };

  const borrar = (c: CuponDelComercio) => {
    const usado = c.uses_count > 0;
    const pregunta = usado
      ? `"${c.code}" ya se usó ${c.uses_count} ${c.uses_count === 1 ? "vez" : "veces"}. No se puede borrar sin romper esos pedidos, así que se va a desactivar. ¿Seguimos?`
      : `¿Borrar la promoción "${c.code}"?`;
    if (!confirm(pregunta)) return;
    empezarGuardado(async () => {
      const r = await borrarCuponAction(slug, businessId, c.id);
      if ("error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(usado ? "Promoción desactivada" : "Promoción borrada");
    });
  };

  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="flex items-start justify-between gap-3 mb-1">
        <h2 className="text-headline-md font-semibold">Tus promociones</h2>
        {cupones.length > 0 && (
          <button
            type="button"
            onClick={abrirNuevo}
            className={buttonClasses({ size: "sm" })}
          >
            <Plus className="size-4" />
            Nueva
          </button>
        )}
      </div>
      {/* La frase que más importa de toda la pantalla: el descuento sale del
          pago al comercio. Si se entera después de dar veinte cupones, el
          problema no es el número, es la confianza. */}
      <p className="text-body-sm text-on-surface-variant mb-4">
        El descuento lo ponés vos: se descuenta de lo que cobrás por ese pedido.
        La comisión de Piki también baja, porque se calcula sobre lo que
        cobraste de verdad.
      </p>

      {cupones.length === 0 ? (
        <div className="text-center py-8">
          <div className="size-14 mx-auto rounded-full bg-primary/10 flex items-center justify-center mb-3 text-primary">
            <TicketPercent className="size-6" />
          </div>
          <p className="text-body-md font-semibold mb-1">
            Todavía no tenés promociones
          </p>
          <p className="text-body-sm text-on-surface-variant mb-4">
            Un descuento con código para tus clientes. Por ejemplo, 10% los
            martes.
          </p>
          <button
            type="button"
            onClick={abrirNuevo}
            className={buttonClasses({ size: "lg" })}
          >
            <Plus className="size-5" />
            Crear promoción
          </button>
        </div>
      ) : (
        <ul className="space-y-2">
          {cupones.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-3 bg-surface-container-low rounded-xl px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-body-md font-bold tracking-wide">
                    {c.code}
                  </span>
                  {!c.is_active && (
                    <span className="text-label-md text-on-surface-variant border border-outline-variant rounded-full px-2 py-0.5">
                      Pausada
                    </span>
                  )}
                </div>
                <p className="text-label-md text-on-surface-variant">
                  {describir(c)}
                  {c.min_order_amount
                    ? ` · desde ${formatARS(c.min_order_amount)}`
                    : ""}
                  {` · usada ${c.uses_count} ${c.uses_count === 1 ? "vez" : "veces"}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => abrirEdicion(c)}
                aria-label={`Editar ${c.code}`}
                className="size-11 shrink-0 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high"
              >
                <Pencil className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => borrar(c)}
                aria-label={`Borrar ${c.code}`}
                className="size-11 shrink-0 rounded-full flex items-center justify-center text-error hover:bg-error/10"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={abierto}
        onClose={() => setAbierto(false)}
        title={editando ? "Editar promoción" : "Nueva promoción"}
        size="md"
      >
        <FormularioCupon
          key={editando?.id ?? "nuevo"}
          nombreComercio={nombreComercio}
          inicial={editando}
          guardando={guardando}
          onGuardar={guardar}
        />
      </Modal>
    </section>
  );
}

function FormularioCupon({
  nombreComercio,
  inicial,
  guardando,
  onGuardar,
}: {
  nombreComercio: string;
  inicial: CuponDelComercio | null;
  guardando: boolean;
  onGuardar: (input: CuponInput) => void;
}) {
  // free_delivery no se puede elegir —lo paga Piki, no el comercio, y la base
  // lo rechaza— así que un cupón viejo de ese tipo cae en porcentaje.
  const [tipo, setTipo] = useState<"percentage" | "fixed_amount">(
    inicial?.type === "fixed_amount" ? "fixed_amount" : "percentage",
  );
  const [valor, setValor] = useState(String(inicial?.value ?? 10));
  const [codigo, setCodigo] = useState(inicial?.code ?? "");
  const [descripcion, setDescripcion] = useState(inicial?.description ?? "");
  const [minimo, setMinimo] = useState(
    inicial?.min_order_amount ? String(inicial.min_order_amount) : "",
  );
  const [hasta, setHasta] = useState(inicial?.valid_until?.slice(0, 10) ?? "");
  const [maxUsos, setMaxUsos] = useState(
    inicial?.max_uses ? String(inicial.max_uses) : "",
  );
  const [unaPorPersona, setUnaPorPersona] = useState(
    (inicial?.max_uses_per_user ?? 1) === 1,
  );
  const [activa, setActiva] = useState(inicial?.is_active ?? true);

  const sugerido = sugerirCodigo(nombreComercio, Number(valor));

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    const v = Number(valor);
    const code = (codigo || sugerido).trim().toUpperCase();

    // Se avisa acá además de en la base: un error de validación que vuelve del
    // servidor llega como toast y te borra el contexto de qué campo estaba mal.
    if (!/^[A-Z0-9]{3,24}$/.test(code)) {
      toast.error("El código tiene que tener entre 3 y 24 letras o números.");
      return;
    }
    if (tipo === "percentage" && (v < 1 || v > 50)) {
      toast.error("El porcentaje tiene que estar entre 1 y 50.");
      return;
    }
    if (tipo === "fixed_amount" && v <= 0) {
      toast.error("El descuento tiene que ser mayor a cero.");
      return;
    }

    onGuardar({
      id: inicial?.id,
      code,
      description: descripcion,
      type: tipo,
      value: v,
      min_order_amount: minimo ? Number(minimo) : null,
      max_uses: maxUsos ? Number(maxUsos) : null,
      max_uses_per_user: unaPorPersona ? 1 : 999,
      // El día entero, hasta la medianoche de Argentina.
      valid_until: hasta ? `${hasta}T23:59:59-03:00` : null,
      is_active: activa,
    });
  };

  return (
    <form onSubmit={enviar} className="space-y-4">
      <div>
        <span className="text-label-md text-on-surface-variant">Descuento</span>
        <div className="mt-1 flex gap-2">
          <div className="flex rounded-xl bg-surface-container-low p-1 shrink-0">
            {(["percentage", "fixed_amount"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={
                  "min-h-9 px-4 rounded-lg text-label-lg font-bold " +
                  (tipo === t
                    ? "bg-primary text-on-primary"
                    : "text-on-surface-variant")
                }
              >
                {t === "percentage" ? "%" : "$"}
              </button>
            ))}
          </div>
          <input
            type="number"
            inputMode="numeric"
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            min={1}
            max={tipo === "percentage" ? 50 : undefined}
            required
            className={CAMPO}
          />
        </div>
        {tipo === "percentage" && (
          <p className="text-label-md text-on-surface-variant mt-1">
            Hasta 50%. Más que eso, casi no te queda nada del pedido.
          </p>
        )}
      </div>

      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Código que escribe el cliente
        </span>
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.toUpperCase())}
          placeholder={sugerido}
          maxLength={24}
          className={`${CAMPO} mt-1 font-bold tracking-wide`}
        />
        <span className="text-label-md text-on-surface-variant">
          {codigo
            ? "Sólo letras y números."
            : `Si lo dejás vacío usamos ${sugerido}.`}
        </span>
      </label>

      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Para qué es (opcional)
        </span>
        <input
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder="Promo de los martes"
          maxLength={120}
          className={`${CAMPO} mt-1`}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Compra mínima
          </span>
          <input
            type="number"
            inputMode="numeric"
            value={minimo}
            onChange={(e) => setMinimo(e.target.value)}
            placeholder="Sin mínimo"
            min={0}
            className={`${CAMPO} mt-1`}
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Vence el
          </span>
          <input
            type="date"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className={`${CAMPO} mt-1`}
          />
        </label>
      </div>

      <label className="block">
        <span className="text-label-md text-on-surface-variant">
          Máximo de usos en total
        </span>
        <input
          type="number"
          inputMode="numeric"
          value={maxUsos}
          onChange={(e) => setMaxUsos(e.target.value)}
          placeholder="Sin límite"
          min={1}
          className={`${CAMPO} mt-1`}
        />
      </label>

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          checked={unaPorPersona}
          onChange={(e) => setUnaPorPersona(e.target.checked)}
          className="size-4"
        />
        Una sola vez por persona
      </label>

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          checked={activa}
          onChange={(e) => setActiva(e.target.checked)}
          className="size-4"
        />
        Activa
      </label>

      <button
        type="submit"
        disabled={guardando}
        className={buttonClasses({ size: "lg", block: true })}
      >
        {guardando ? "Guardando…" : inicial ? "Guardar cambios" : "Crear promoción"}
      </button>
    </form>
  );
}
