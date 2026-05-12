"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { updateBusinessSettingsAction } from "./actions";

type Business = {
  id: string;
  description: string;
  phone: string;
  min_order_amount: number | null;
  avg_prep_time_minutes: number | null;
  cover_url: string;
  accepts_scheduled: boolean;
  delivery_radius_km: number | null;
};

export function SettingsForm({
  slug,
  business,
}: {
  slug: string;
  business: Business;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [b, setB] = useState(business);

  const submit = () => {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const r = await updateBusinessSettingsAction(slug, business.id, {
        description: b.description,
        phone: b.phone,
        min_order_amount: b.min_order_amount,
        avg_prep_time_minutes: b.avg_prep_time_minutes,
        cover_url: b.cover_url,
        accepts_scheduled: b.accepts_scheduled,
        delivery_radius_km: b.delivery_radius_km,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "Algo salió mal.";
        setError(msg);
        toast.error(msg);
      } else {
        setSaved(true);
        toast.success("Cambios guardados");
        router.refresh();
      }
    });
  };

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-4">
      <Field label="Descripción">
        <textarea
          value={b.description}
          onChange={(e) => setB({ ...b, description: e.target.value })}
          rows={3}
          placeholder="Contales a tus clientes qué hacés."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
        />
      </Field>

      <Field label="Teléfono de contacto">
        <input
          type="tel"
          value={b.phone}
          onChange={(e) => setB({ ...b, phone: e.target.value })}
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field label="Mínimo del pedido (ARS)">
          <input
            type="number"
            inputMode="numeric"
            value={b.min_order_amount ?? ""}
            onChange={(e) =>
              setB({
                ...b,
                min_order_amount: e.target.value === "" ? null : Number(e.target.value),
              })
            }
            placeholder="0"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </Field>
        <Field label="Tiempo de preparación (min)">
          <input
            type="number"
            inputMode="numeric"
            value={b.avg_prep_time_minutes ?? ""}
            onChange={(e) =>
              setB({
                ...b,
                avg_prep_time_minutes:
                  e.target.value === "" ? null : Number(e.target.value),
              })
            }
            placeholder="30"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
          />
        </Field>
      </div>

      <Field label="URL de la portada">
        <input
          type="url"
          value={b.cover_url}
          onChange={(e) => setB({ ...b, cover_url: e.target.value })}
          placeholder="https://..."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
      </Field>

      <Field label="Radio máximo de entrega (km, opcional)">
        <input
          type="number"
          inputMode="decimal"
          step="0.5"
          min="0"
          value={b.delivery_radius_km ?? ""}
          onChange={(e) =>
            setB({
              ...b,
              delivery_radius_km:
                e.target.value === "" ? null : Number(e.target.value),
            })
          }
          placeholder="Sin límite (usa la zona de Piki)"
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
        />
        <span className="text-label-md text-on-surface-variant mt-1 inline-block">
          Dejá vacío para entregar en toda la zona de Piki. Si seteás un valor,
          tus pedidos van a llegar como máximo a esa distancia desde tu local.
        </span>
      </Field>

      <label className="flex items-center gap-2 text-body-sm">
        <input
          type="checkbox"
          checked={b.accepts_scheduled}
          onChange={(e) =>
            setB({ ...b, accepts_scheduled: e.target.checked })
          }
          className="accent-primary"
        />
        Acepto pedidos programados
      </label>

      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {saved && !error && (
        <p className="text-body-sm text-success bg-success/15 rounded-lg px-3 py-2">
          Cambios guardados.
        </p>
      )}

      <button
        type="button"
        disabled={pending}
        onClick={submit}
        className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Guardar cambios
      </button>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}
