"use client";

import { useActionState } from "react";
import { createBusinessAction } from "./actions";
import { Loader2 } from "@/components/icons";

type Category = { slug: string; name: string };

export function NewBusinessForm({ categories }: { categories: Category[] }) {
  const [state, action, pending] = useActionState(createBusinessAction, null);
  return (
    <form
      action={action}
      className="space-y-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card"
    >
      <Field label="Nombre del comercio" name="name" required maxLength={80} />

      <Field label="Categoría" name="category_slug" required>
        <select
          name="category_slug"
          required
          defaultValue=""
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
        >
          <option value="" disabled>
            Elegí una…
          </option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>

      <Field
        label="Teléfono"
        name="phone"
        required
        type="tel"
        placeholder="+54 9 3755 ..."
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-2">
          <Field label="Calle" name="street" required />
        </div>
        <div className="col-span-1">
          <Field label="Número" name="number" />
        </div>
      </div>

      <Field label="Barrio" name="neighborhood" />

      <Field label="Descripción (opcional)" name="description">
        <textarea
          name="description"
          rows={3}
          maxLength={300}
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md resize-y"
        />
      </Field>

      {state?.error ? (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-70"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Enviar para revisión
      </button>
    </form>
  );
}

function Field({
  label,
  name,
  required,
  type = "text",
  placeholder,
  maxLength,
  children,
}: {
  label: string;
  name: string;
  required?: boolean;
  type?: string;
  placeholder?: string;
  maxLength?: number;
  children?: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">
        {label}
        {required && <span className="text-error"> *</span>}
      </span>
      {children ?? (
        <input
          type={type}
          name={name}
          required={required}
          placeholder={placeholder}
          maxLength={maxLength}
          className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
        />
      )}
    </label>
  );
}
