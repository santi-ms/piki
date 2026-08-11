"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  setCityPreLaunchAction,
  setCityActiveAction,
  setCityLaunchCommissionAction,
  createCityAction,
} from "./actions";
import { Loader2 } from "@/components/icons";
import { formatDateAR } from "@/lib/utils";

type City = {
  id: string;
  name: string;
  slug: string;
  active: boolean;
  is_pre_launch: boolean;
  launch_commission_rate: number | null;
  launch_commission_days: number;
  launch_commission_until: string | null;
  // Los resuelve el server component: comparar contra el reloj durante el
  // render rompe la regla de pureza de React.
  promoVigente: boolean;
  promoDiasRestantes: number;
  businessCount: number;
  riderCount: number;
};

export function CiudadesClient({ cities }: { cities: City[] }) {
  return (
    <div className="space-y-5">
      <ul className="space-y-3">
        {cities.map((c) => (
          <CityRow key={c.id} city={c} />
        ))}
      </ul>
      <NewCityForm />
    </div>
  );
}

function CityRow({ city }: { city: City }) {
  const [pending, start] = useTransition();

  const toggleLaunch = () => {
    start(async () => {
      const r = await setCityPreLaunchAction(city.id, !city.is_pre_launch);
      if (r && "error" in r) toast.error(r.error);
      else toast.success(city.is_pre_launch ? "Ciudad lanzada" : "Ciudad puesta en pre-launch");
    });
  };

  const toggleActive = () => {
    start(async () => {
      const r = await setCityActiveAction(city.id, !city.active);
      if (r && "error" in r) toast.error(r.error);
      else toast.success(city.active ? "Ciudad desactivada" : "Ciudad activada");
    });
  };

  return (
    <li className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-body-md font-bold text-on-surface">{city.name}</h2>
            <span className="text-label-md text-on-surface-variant font-mono">
              /{city.slug}
            </span>
          </div>
          <p className="text-label-md text-on-surface-variant mt-0.5">
            {city.businessCount} {city.businessCount === 1 ? "comercio activo" : "comercios activos"}
            {" · "}
            {city.riderCount} {city.riderCount === 1 ? "rider activo" : "riders activos"}
          </p>
          <div className="flex items-center gap-2 mt-2">
            {!city.active && (
              <span className="text-label-md bg-error-container text-on-error-container px-2.5 py-1 rounded-full font-semibold">
                Inactiva
              </span>
            )}
            {city.is_pre_launch ? (
              <span className="text-label-md bg-tertiary-container/40 text-tertiary px-2.5 py-1 rounded-full font-semibold">
                Próximamente
              </span>
            ) : (
              <span className="text-label-md bg-success-container text-on-success-container px-2.5 py-1 rounded-full font-semibold">
                Lanzada
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {pending && <Loader2 className="size-4 animate-spin text-on-surface-variant" />}
          <button
            type="button"
            disabled={pending}
            onClick={toggleActive}
            className="px-3 py-1.5 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
          >
            {city.active ? "Desactivar" : "Activar"}
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={toggleLaunch}
            className="px-3 py-1.5 rounded-full text-label-md font-bold bg-primary text-on-primary hover:opacity-90 disabled:opacity-60"
          >
            {city.is_pre_launch ? "Lanzar ciudad" : "Volver a pre-launch"}
          </button>
        </div>
      </div>

      <PromoDeLanzamiento city={city} />
    </li>
  );
}

// Comisión bonificada para abrir la ciudad. Se muestra siempre —también cuando
// no hay promo— porque olvidarse de configurarla antes de lanzar es el error
// que más caro sale: una vez lanzada, el reloj ya arrancó.
function PromoDeLanzamiento({ city }: { city: City }) {
  const [editando, setEditando] = useState(false);
  const [pending, start] = useTransition();
  const [tasa, setTasa] = useState(String(city.launch_commission_rate ?? 0));
  const [dias, setDias] = useState(String(city.launch_commission_days));

  const guardar = (rate: number | null) => {
    start(async () => {
      const r = await setCityLaunchCommissionAction(city.id, rate, Number(dias));
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success(rate === null ? "Promo quitada." : "Promo guardada.");
      setEditando(false);
    });
  };

  const vence = city.launch_commission_until
    ? new Date(city.launch_commission_until)
    : null;
  const vigente = city.promoVigente;
  const diasRestantes = city.promoDiasRestantes;

  let estado: React.ReactNode;
  if (city.launch_commission_rate === null) {
    estado = <span className="text-on-surface-variant">Sin promo de lanzamiento</span>;
  } else if (vence === null) {
    estado = (
      <span className="text-on-surface">
        <strong>{city.launch_commission_rate}% de comisión</strong> los primeros{" "}
        {city.launch_commission_days} días — el reloj arranca al lanzar la ciudad
      </span>
    );
  } else if (vigente) {
    estado = (
      <span className="text-on-surface">
        <strong>{city.launch_commission_rate}% de comisión</strong> hasta el{" "}
        {formatDateAR(vence, { day: "2-digit", month: "2-digit", year: "numeric" })} —
        {" "}
        {diasRestantes === 1 ? "queda 1 día" : `quedan ${diasRestantes} días`}
      </span>
    );
  } else {
    estado = (
      <span className="text-on-surface-variant">
        Promo terminada el{" "}
        {formatDateAR(vence, { day: "2-digit", month: "2-digit", year: "numeric" })} — pagan
        la tarifa normal
      </span>
    );
  }

  return (
    <div className="mt-4 pt-4 border-t border-outline-variant/40">
      {editando ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="block">
              <span className="text-label-md text-on-surface-variant">Comisión (%)</span>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                value={tasa}
                onChange={(e) => setTasa(e.target.value)}
                className="mt-1 w-28 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
              />
            </label>
            <label className="block">
              <span className="text-label-md text-on-surface-variant">Duración (días)</span>
              <input
                type="number"
                min={1}
                max={365}
                value={dias}
                onChange={(e) => setDias(e.target.value)}
                className="mt-1 w-28 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
              />
            </label>
            {pending && <Loader2 className="size-4 animate-spin text-on-surface-variant mb-3" />}
          </div>
          {!city.is_pre_launch && city.launch_commission_until === null && (
            <p className="text-label-md text-error">
              Esta ciudad ya está lanzada: configurar la promo ahora no la activa. El
              reloj sólo arranca al pasar de &ldquo;Próximamente&rdquo; a lanzada.
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setEditando(false)}
              disabled={pending}
              className="px-3 py-1.5 rounded-full text-label-md font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => guardar(Number(tasa))}
              disabled={pending}
              className="px-3 py-1.5 rounded-full text-label-md font-bold bg-primary text-on-primary hover:opacity-90 disabled:opacity-60"
            >
              Guardar
            </button>
            {city.launch_commission_rate !== null && (
              <button
                type="button"
                onClick={() => guardar(null)}
                disabled={pending}
                className="px-3 py-1.5 rounded-full text-label-md font-semibold text-error hover:bg-error-container/30 disabled:opacity-60"
              >
                Quitar promo
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-label-md">
            <span className="text-on-surface-variant">Comisión de lanzamiento: </span>
            {estado}
          </p>
          <button
            type="button"
            onClick={() => setEditando(true)}
            className="px-3 py-1.5 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container shrink-0"
          >
            {city.launch_commission_rate === null ? "Configurar" : "Editar"}
          </button>
        </div>
      )}
    </div>
  );
}

function NewCityForm() {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [form, setForm] = useState({ name: "", slug: "", lat: "", lng: "" });

  const submit = () => {
    if (!form.name.trim() || !form.slug.trim() || !form.lat || !form.lng) {
      toast.error("Completá todos los campos.");
      return;
    }
    start(async () => {
      const r = await createCityAction({
        name: form.name.trim(),
        slug: form.slug.trim().toLowerCase(),
        centerLat: Number(form.lat),
        centerLng: Number(form.lng),
      });
      if (r && "error" in r) {
        toast.error(r.error);
        return;
      }
      toast.success("Ciudad creada en modo pre-launch.");
      setForm({ name: "", slug: "", lat: "", lng: "" });
      setOpen(false);
    });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="px-4 py-2 rounded-full text-label-md font-semibold border border-outline-variant/60 text-on-surface-variant hover:bg-surface-container"
      >
        + Nueva ciudad
      </button>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-3 max-w-md">
      <h3 className="text-body-md font-bold">Nueva ciudad</h3>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">Nombre</span>
        <input
          type="text"
          value={form.name}
          onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))}
          placeholder="Posadas"
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
        />
      </label>
      <label className="block">
        <span className="text-label-md text-on-surface-variant">Slug (URL)</span>
        <input
          type="text"
          value={form.slug}
          onChange={(e) => setForm((v) => ({ ...v, slug: e.target.value }))}
          placeholder="posadas"
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
        />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Latitud centro</span>
          <input
            type="text"
            value={form.lat}
            onChange={(e) => setForm((v) => ({ ...v, lat: e.target.value }))}
            placeholder="-27.3671"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Longitud centro</span>
          <input
            type="text"
            value={form.lng}
            onChange={(e) => setForm((v) => ({ ...v, lng: e.target.value }))}
            placeholder="-55.8961"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-sm"
          />
        </label>
      </div>
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => setOpen(false)}
          disabled={pending}
          className="px-4 py-2 rounded-full text-label-md font-semibold text-on-surface-variant hover:bg-surface-container disabled:opacity-60"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="px-4 py-2 rounded-full text-label-md font-bold bg-primary text-on-primary hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Creando…" : "Crear ciudad"}
        </button>
      </div>
    </div>
  );
}
