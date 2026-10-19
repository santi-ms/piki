"use client";

import { useTransition } from "react";
import { MapPin } from "@/components/icons";
import { setAdminCityAction } from "../actions";

// Selector de ciudad global del panel. Cambia la cookie y refresca para que
// todas las vistas (Inicio, Pedidos, etc.) se filtren por la ciudad elegida.
export function AdminCitySelector({
  cities,
  current,
  collapsed,
}: {
  cities: { slug: string; name: string }[];
  current: string | null;
  collapsed?: boolean;
}) {
  const [pending, start] = useTransition();

  if (collapsed) {
    return (
      <div className="flex justify-center py-2" title="Ciudad">
        <MapPin className="size-5 text-white/40" />
      </div>
    );
  }

  return (
    <div className="px-3 py-2 border-b border-white/10">
      <label className="text-label-sm text-white/40 flex items-center gap-1.5 mb-1">
        <MapPin className="size-3.5" />
        Ciudad
      </label>
      <select
        value={current ?? "todas"}
        disabled={pending}
        onChange={(e) => {
          const slug = e.target.value;
          start(async () => {
            // La acción guarda la cookie y revalida el layout; Next ya
            // devuelve la sección actualizada en esa misma respuesta.
            await setAdminCityAction(slug);
          });
        }}
        className="w-full bg-white/10 text-white text-body-sm rounded-lg px-2 py-1.5 border border-white/10 focus:outline-none focus:border-white/30 disabled:opacity-50"
      >
        <option value="todas" className="text-on-surface">
          Todas las ciudades
        </option>
        {cities.map((c) => (
          <option key={c.slug} value={c.slug} className="text-on-surface">
            {c.name}
          </option>
        ))}
      </select>
    </div>
  );
}
