"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, X, Pencil } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import {
  createOptionGroupAction,
  renameOptionGroupAction,
  deleteOptionGroupAction,
  createOptionAction,
  updateOptionAction,
  deleteOptionAction,
} from "./actions";

export type ProductOption = {
  id: string;
  name: string;
  price_delta: number;
  is_available: boolean;
  display_order: number;
};
export type OptionGroup = {
  id: string;
  name: string;
  display_order: number;
  options: ProductOption[];
};

// Precio con formato AR tolerante (punto = miles, coma = decimal). Acepta
// negativos (ej. una opción que resta). "" → 0.
function parsePrice(raw: string): number {
  const neg = raw.trim().startsWith("-");
  const cleaned = raw.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  if (cleaned === "" || cleaned === ".") return 0;
  const n = Number(cleaned);
  return neg ? -n : n;
}

export function OptionGroupsManager({
  slug,
  businessId,
  groups,
}: {
  slug: string;
  businessId: string;
  groups: OptionGroup[];
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [newGroup, setNewGroup] = useState("");

  const run = (fn: () => Promise<{ ok: true } | { error: string }>, onOk?: () => void) => {
    start(async () => {
      const r = await fn();
      if (r && "error" in r) toast.error(r.error);
      else {
        onOk?.();
        router.refresh();
      }
    });
  };

  return (
    <section className="mt-8">
      <h2 className="text-headline-md font-bold mb-1">Grupos de opciones</h2>
      <p className="text-body-sm text-on-surface-variant mb-3">
        Armá una vez tus opciones (tamaños, agregados, gustos…) y después
        asignalas a los productos que quieras. Opcional — si tus productos no
        tienen variantes, no hace falta tocar nada acá.
      </p>

      <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-card mb-4 flex gap-2">
        <input
          type="text"
          value={newGroup}
          onChange={(e) => setNewGroup(e.target.value)}
          placeholder="Nuevo grupo (ej: Tamaño, Gustos)"
          onKeyDown={(e) => {
            if (e.key === "Enter" && newGroup.trim()) {
              run(() => createOptionGroupAction(slug, businessId, newGroup), () => setNewGroup(""));
            }
          }}
          /* min-w-0: sin esto el input no baja de su ancho intrínseco y la
             fila se sale de la pantalla en el celular. */
          className="min-w-0 flex-1 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
        <button
          type="button"
          disabled={pending || !newGroup.trim()}
          onClick={() =>
            run(() => createOptionGroupAction(slug, businessId, newGroup), () => setNewGroup(""))
          }
          className="shrink-0 bg-primary text-on-primary font-semibold px-4 py-2 rounded-full text-body-sm flex items-center gap-2 disabled:opacity-60"
        >
          <Plus className="size-4" /> Crear
        </button>
      </div>

      <div className="space-y-4">
        {groups.map((g) => (
          <GroupBlock key={g.id} slug={slug} group={g} pending={pending} run={run} />
        ))}
      </div>
    </section>
  );
}

function GroupBlock({
  slug,
  group,
  pending,
  run,
}: {
  slug: string;
  group: OptionGroup;
  pending: boolean;
  run: (fn: () => Promise<{ ok: true } | { error: string }>, onOk?: () => void) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState(group.name);
  const [confirmDel, setConfirmDel] = useState(false);
  const [optName, setOptName] = useState("");
  const [optPrice, setOptPrice] = useState("");

  const options = [...group.options].sort((a, b) => a.display_order - b.display_order);

  const addOption = () => {
    if (!optName.trim()) return;
    run(
      () => createOptionAction(slug, group.id, { name: optName, price_delta: parsePrice(optPrice) }),
      () => {
        setOptName("");
        setOptPrice("");
      },
    );
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-4 shadow-card">
      <header className="flex items-center justify-between gap-2 mb-3">
        {renaming ? (
          <div className="flex flex-wrap flex-1 gap-2">
            <input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") { run(() => renameOptionGroupAction(slug, group.id, name)); setRenaming(false); }
                if (e.key === "Escape") setRenaming(false);
              }}
              className="min-w-0 flex-1 basis-full sm:basis-0 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-1.5 text-headline-md font-semibold"
            />
            <button type="button" onClick={() => { run(() => renameOptionGroupAction(slug, group.id, name)); setRenaming(false); }} className="shrink-0 bg-primary text-on-primary font-semibold px-3 py-1.5 rounded-full text-label-md">Guardar</button>
            <button type="button" onClick={() => setRenaming(false)} className="shrink-0 text-on-surface-variant px-2 py-1.5 text-label-md">Cancelar</button>
          </div>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <h3 className="text-headline-md font-semibold truncate">{group.name}</h3>
            <button type="button" onClick={() => setRenaming(true)} aria-label="Renombrar grupo" className="shrink-0 size-7 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-high">
              <Pencil className="size-3.5" />
            </button>
          </div>
        )}
        {!renaming && (
          confirmDel ? (
            <span className="flex items-center gap-1 shrink-0">
              <button type="button" onClick={() => setConfirmDel(false)} className="text-label-md text-on-surface-variant px-2 py-1.5">Cancelar</button>
              <button type="button" onClick={() => { run(() => deleteOptionGroupAction(slug, group.id)); setConfirmDel(false); }} className="text-label-md text-error font-semibold bg-error-container/60 px-3 py-1.5 rounded-full">Confirmar</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmDel(true)} className="shrink-0 text-error font-semibold px-2 py-1.5 text-label-md">Eliminar</button>
          )
        )}
      </header>

      {options.length > 0 ? (
        <ul className="divide-y divide-outline-variant/40 mb-3">
          {options.map((o) => (
            <OptionRow key={o.id} slug={slug} option={o} pending={pending} run={run} />
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-on-surface-variant mb-3">Sin opciones todavía.</p>
      )}

      {/* En el celular no entran los tres controles en una línea: el nombre
          ocupa toda la primera fila (basis-full) y precio + botón bajan a la
          segunda. Desde sm vuelve a ser una sola fila. */}
      <div className="flex flex-wrap gap-2">
        <input
          type="text"
          value={optName}
          onChange={(e) => setOptName(e.target.value)}
          placeholder="Opción (ej: Grande)"
          onKeyDown={(e) => { if (e.key === "Enter") addOption(); }}
          className="min-w-0 flex-1 basis-full sm:basis-0 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
        />
        <input
          type="text"
          inputMode="numeric"
          value={optPrice}
          onChange={(e) => setOptPrice(e.target.value.replace(/[^\d.,-]/g, ""))}
          placeholder="+$ (opcional)"
          onKeyDown={(e) => { if (e.key === "Enter") addOption(); }}
          className="w-24 sm:w-28 shrink-0 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
        />
        <button
          type="button"
          disabled={pending || !optName.trim()}
          onClick={addOption}
          className="shrink-0 bg-primary-container/20 text-primary font-semibold px-3 py-2 rounded-full text-label-md flex items-center gap-1 disabled:opacity-60"
        >
          <Plus className="size-3.5" /> Opción
        </button>
      </div>
    </div>
  );
}

function OptionRow({
  slug,
  option,
  pending,
  run,
}: {
  slug: string;
  option: ProductOption;
  pending: boolean;
  run: (fn: () => Promise<{ ok: true } | { error: string }>, onOk?: () => void) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [borrando, setBorrando] = useState(false);
  const [name, setName] = useState(option.name);
  const [price, setPrice] = useState(
    option.price_delta ? String(option.price_delta) : "",
  );

  if (editing) {
    return (
      <li className="py-2 flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 basis-full sm:basis-0 bg-surface-container-low border border-outline-variant/60 rounded-lg px-2 py-1 text-body-sm"
        />
        <input
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^\d.,-]/g, ""))}
          placeholder="+$"
          className="w-20 sm:w-24 shrink-0 bg-surface-container-low border border-outline-variant/60 rounded-lg px-2 py-1 text-body-sm"
        />
        <button
          type="button"
          onClick={() => {
            run(
              () =>
                updateOptionAction(slug, option.id, {
                  name,
                  price_delta: parsePrice(price),
                  is_available: option.is_available,
                }),
              () => setEditing(false),
            );
          }}
          className="shrink-0 bg-primary text-on-primary px-3 py-1 rounded-full text-label-md font-semibold"
        >
          Guardar
        </button>
        <button type="button" onClick={() => setEditing(false)} className="shrink-0 text-on-surface-variant text-label-md px-1">Cancelar</button>
      </li>
    );
  }

  return (
    <li className="py-2 flex items-center gap-2">
      <span className="min-w-0 flex-1 text-body-md truncate">
        {option.name}
        {!option.is_available && (
          <span className="ml-2 text-label-md text-on-surface-variant">(pausada)</span>
        )}
      </span>
      {option.price_delta !== 0 && (
        <span className="shrink-0 text-body-sm font-semibold text-primary">
          {option.price_delta > 0 ? "+" : "−"}
          {formatARS(Math.abs(Number(option.price_delta)))}
        </span>
      )}
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          run(() =>
            updateOptionAction(slug, option.id, {
              name: option.name,
              price_delta: Number(option.price_delta),
              is_available: !option.is_available,
            }),
          )
        }
        aria-pressed={option.is_available}
        className={`min-h-11 text-label-md font-semibold px-3 rounded-full ${
          option.is_available
            ? "bg-success-container text-on-success-container"
            : "bg-surface-container-high text-on-surface"
        }`}
      >
        {option.is_available ? "Activa" : "Pausada"}
      </button>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="min-h-11 px-3 text-primary font-semibold text-label-md"
      >
        Editar
      </button>
      {/* Borrar una opción era UN toque sin vuelta atrás, mientras que borrar
          un producto o una categoría pide confirmación. Ahora pide lo mismo. */}
      {borrando ? (
        <span className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setBorrando(false)}
            className="min-h-11 px-3 text-label-md font-semibold text-on-surface-variant"
          >
            No
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => deleteOptionAction(slug, option.id))}
            className="min-h-11 px-3 rounded-full text-label-md font-bold bg-error text-on-error disabled:opacity-60"
          >
            Eliminar
          </button>
        </span>
      ) : (
        <button
          type="button"
          onClick={() => setBorrando(true)}
          aria-label={`Eliminar la opción ${option.name}`}
          className="size-11 shrink-0 rounded-full text-error flex items-center justify-center"
        >
          <X className="size-4" />
        </button>
      )}
    </li>
  );
}
