import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * El campo de texto de Piki, con su etiqueta arriba.
 *
 * Estaba escrito a mano en 24 lugares con tres alturas distintas (py-2, py-2.5
 * y py-3) y dos radios. La versión buena vivía adentro de checkout-form.tsx:
 * es la única que además del borde de foco trae el anillo
 * (`focus-visible:ring`), que es lo que hace visible el campo activo cuando se
 * navega con teclado. Esto es esa versión, para toda la app.
 *
 * min-h-11 (44px) es el mínimo táctil: los campos de py-2 quedaban en 36px, y
 * en un celular errarle a un campo obliga a tocar dos veces.
 *
 * `hint` y `error` son el mismo renglón de abajo: si hay error gana el error,
 * porque un campo mal completado no necesita que además le recuerden el
 * formato — necesita saber qué corregir.
 */
export function Input({
  label,
  hint,
  error,
  className,
  id,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & {
  label?: string;
  hint?: string;
  error?: string | null;
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = `${inputId}-help`;
  return (
    <label className="block">
      {label && (
        <span className="text-label-md text-on-surface-variant">
          {label}
          {props.required && <span className="text-error"> *</span>}
        </span>
      )}
      <input
        {...props}
        id={inputId}
        aria-describedby={[props["aria-describedby"], (error || hint) ? descriptionId : null].filter(Boolean).join(" ") || undefined}
        aria-invalid={error ? true : undefined}
        className={cn(
          "mt-1 w-full min-h-11 bg-surface-container-low rounded-xl px-3 py-2.5 text-body-md",
          "border focus:outline-none focus-visible:ring-2",
          error
            ? "border-error focus-visible:ring-error/40"
            : "border-outline-variant/60 focus:border-primary focus-visible:ring-primary/40",
          className,
        )}
      />
      {(error || hint) && (
        <span
          id={descriptionId}
          role={error ? "alert" : undefined}
          className={cn(
            "text-label-md mt-1 inline-block",
            error ? "text-on-error-container" : "text-on-surface-variant",
          )}
        >
          {error || hint}
        </span>
      )}
    </label>
  );
}
