"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { Database } from "@/lib/supabase/types";
import { upsertCouponAction, deleteCouponAction } from "./actions";

type CouponType = Database["public"]["Enums"]["coupon_type"];

export type CouponFormValues = {
  code: string;
  description: string;
  type: CouponType;
  value: number;
  min_order_amount: number | null;
  max_discount: number | null;
  max_uses: number | null;
  max_uses_per_user: number;
  valid_from: string;
  valid_until: string | null;
  is_active: boolean;
};

const TYPE_OPTIONS: { value: CouponType; label: string; hint: string }[] = [
  {
    value: "percentage",
    label: "Porcentaje",
    hint: "Ej: 15% off (usar max_discount para topear)",
  },
  { value: "fixed_amount", label: "Monto fijo", hint: "Ej: $1000 off" },
  { value: "free_delivery", label: "Envío gratis", hint: "Anula el costo de envío" },
];

function toIsoOrNull(local: string | null): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function CouponForm({
  initial,
  couponId,
  usesCount,
}: {
  initial: CouponFormValues;
  couponId?: string;
  usesCount: number;
}) {
  const router = useRouter();
  const [values, setValues] = useState<CouponFormValues>(initial);
  const [pending, startTransition] = useTransition();
  const [deleting, startDeleting] = useTransition();

  const update = <K extends keyof CouponFormValues>(
    key: K,
    val: CouponFormValues[K],
  ) => setValues((v) => ({ ...v, [key]: val }));

  const submit = () => {
    if (!values.code.trim()) {
      toast.error("Ingresá un código.");
      return;
    }
    if (values.type !== "free_delivery" && (!values.value || values.value <= 0)) {
      toast.error("El valor del descuento debe ser mayor a 0.");
      return;
    }
    startTransition(async () => {
      const validFromIso =
        toIsoOrNull(values.valid_from) ?? new Date().toISOString();
      const result = await upsertCouponAction({
        id: couponId,
        code: values.code.trim().toUpperCase(),
        description: values.description,
        type: values.type,
        value: values.type === "free_delivery" ? 0 : values.value,
        min_order_amount: values.min_order_amount,
        max_discount: values.type === "percentage" ? values.max_discount : null,
        max_uses: values.max_uses,
        max_uses_per_user: values.max_uses_per_user,
        valid_from: validFromIso,
        valid_until: toIsoOrNull(values.valid_until),
        is_active: values.is_active,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(couponId ? "Cupón actualizado." : "Cupón creado.");
      router.push("/admin-piki/cupones");
      router.refresh();
    });
  };

  const remove = () => {
    if (!couponId) return;
    const msg =
      usesCount > 0
        ? "Este cupón ya fue usado. Se va a desactivar en lugar de borrarse. ¿Continuar?"
        : "¿Borrar este cupón?";
    if (!confirm(msg)) return;
    startDeleting(async () => {
      const result = await deleteCouponAction(couponId);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success("Cupón eliminado.");
      router.push("/admin-piki/cupones");
      router.refresh();
    });
  };

  const showPercentageFields = values.type === "percentage";
  const showAmountField = values.type !== "free_delivery";

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-5">
      <Field
        label="Código"
        hint="Se guarda en mayúsculas. Ej: PIKI10"
      >
        <input
          type="text"
          value={values.code}
          onChange={(e) => update("code", e.target.value.toUpperCase())}
          className="input"
        />
      </Field>

      <Field label="Descripción">
        <input
          type="text"
          value={values.description}
          onChange={(e) => update("description", e.target.value)}
          placeholder="15% en tu primer pedido"
          className="input"
        />
      </Field>

      <Field label="Tipo">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
          {TYPE_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={`p-3 rounded-xl border cursor-pointer ${
                values.type === opt.value
                  ? "border-primary bg-primary-container/15"
                  : "border-outline-variant/60"
              }`}
            >
              <input
                type="radio"
                name="type"
                className="sr-only"
                checked={values.type === opt.value}
                onChange={() => update("type", opt.value)}
              />
              <p className="text-body-md font-semibold">{opt.label}</p>
              <p className="text-label-md text-on-surface-variant">{opt.hint}</p>
            </label>
          ))}
        </div>
      </Field>

      {showAmountField && (
        <Field
          label={
            values.type === "percentage"
              ? "Porcentaje (0-100)"
              : "Monto del descuento"
          }
        >
          <input
            type="number"
            min={0}
            value={values.value}
            onChange={(e) => update("value", Number(e.target.value))}
            className="input"
          />
        </Field>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Mínimo del pedido (opcional)">
          <input
            type="number"
            min={0}
            value={values.min_order_amount ?? ""}
            onChange={(e) =>
              update(
                "min_order_amount",
                e.target.value === "" ? null : Number(e.target.value),
              )
            }
            className="input"
          />
        </Field>
        {showPercentageFields && (
          <Field label="Descuento máximo (opcional)">
            <input
              type="number"
              min={0}
              value={values.max_discount ?? ""}
              onChange={(e) =>
                update(
                  "max_discount",
                  e.target.value === "" ? null : Number(e.target.value),
                )
              }
              className="input"
            />
          </Field>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Máx. usos totales (vacío = ilimitado)">
          <input
            type="number"
            min={0}
            value={values.max_uses ?? ""}
            onChange={(e) =>
              update(
                "max_uses",
                e.target.value === "" ? null : Number(e.target.value),
              )
            }
            className="input"
          />
        </Field>
        <Field label="Máx. usos por usuario">
          <input
            type="number"
            min={1}
            value={values.max_uses_per_user}
            onChange={(e) => update("max_uses_per_user", Number(e.target.value))}
            className="input"
          />
        </Field>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Field label="Válido desde">
          <input
            type="datetime-local"
            value={values.valid_from}
            onChange={(e) => update("valid_from", e.target.value)}
            className="input"
          />
        </Field>
        <Field label="Válido hasta (opcional)">
          <input
            type="datetime-local"
            value={values.valid_until ?? ""}
            onChange={(e) =>
              update("valid_until", e.target.value === "" ? null : e.target.value)
            }
            className="input"
          />
        </Field>
      </div>

      <label className="flex items-center gap-2 text-body-md">
        <input
          type="checkbox"
          checked={values.is_active}
          onChange={(e) => update("is_active", e.target.checked)}
          className="accent-primary"
        />
        Activo
      </label>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        {couponId ? (
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="px-4 py-2 rounded-full text-body-sm font-semibold text-on-error-container bg-error-container/60 hover:bg-error-container disabled:opacity-50"
          >
            {deleting ? "Eliminando…" : "Eliminar"}
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="px-5 py-2.5 rounded-full text-body-sm font-bold bg-primary text-on-primary disabled:opacity-60"
        >
          {pending ? "Guardando…" : couponId ? "Guardar cambios" : "Crear cupón"}
        </button>
      </div>

      <style>{`
        .input {
          width: 100%;
          background: var(--md-sys-color-surface-container-low, #f5f5f5);
          border: 1px solid color-mix(in oklab, currentColor 25%, transparent);
          border-radius: 12px;
          padding: 0.5rem 0.75rem;
          font-size: 0.95rem;
        }
        .input:focus {
          outline: none;
          border-color: var(--md-sys-color-primary, #f97316);
        }
      `}</style>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant block mb-1">
        {label}
      </span>
      {children}
      {hint && (
        <span className="text-label-md text-on-surface-variant block mt-1">
          {hint}
        </span>
      )}
    </label>
  );
}
