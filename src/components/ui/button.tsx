import { Loader2 } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * El botón de Piki.
 *
 * Existe porque el mismo botón primario estaba escrito a mano en 39 lugares
 * con 24 geometrías distintas: 5 alturas (py-2, py-2.5, py-3, py-3.5, py-4),
 * 4 anchos (px-4, px-5, px-6, px-8), 3 pesos (semibold, bold, black) y 3
 * tamaños de texto. Nadie eligió esas diferencias: se fueron acumulando al
 * copiar de una pantalla a la otra. El resultado es que dos botones que hacen
 * lo mismo se ven distinto según en qué pantalla estés.
 *
 * Las tres medidas salen de agrupar lo que ya existía, no de inventar:
 *   lg  — el CTA principal de una pantalla (confirmar pedido, ir al checkout)
 *   md  — el tamaño de siempre, y el mínimo táctil accesible (44px)
 *   sm  — acciones dentro de una fila o una tarjeta
 *
 * `buttonClasses` se exporta aparte porque varios CTA de la app son <Link> de
 * Next, no <button> (por ejemplo "Ir al checkout"), y necesitan verse igual
 * sin dejar de ser links. Así el estilo vive en un solo lugar para los dos.
 */

type Variante = "primary" | "secondary" | "ghost" | "danger";
type Medida = "sm" | "md" | "lg";

const VARIANTES: Record<Variante, string> = {
  primary: "bg-primary text-on-primary shadow-card",
  secondary:
    "bg-surface-container-lowest text-on-surface border border-outline-variant",
  ghost: "bg-transparent text-on-surface-variant",
  danger: "bg-error text-on-error shadow-card",
};

// min-h y no sólo padding: el padding depende del alto de línea del texto que
// caiga adentro, y así el mínimo táctil queda garantizado aunque el contenido
// sea un ícono suelto. 44px es el mínimo de Apple y el que la auditoría
// encontró incumplido en más de 10 botones.
const MEDIDAS: Record<Medida, string> = {
  sm: "min-h-9 px-4 text-label-md gap-1.5",
  md: "min-h-11 px-5 text-body-sm gap-2",
  lg: "min-h-13 px-6 text-body-md gap-2",
};

export function buttonClasses({
  variant = "primary",
  size = "md",
  block = false,
  className,
}: {
  variant?: Variante;
  size?: Medida;
  /** Ocupa todo el ancho disponible. */
  block?: boolean;
  className?: string;
} = {}) {
  return cn(
    "inline-flex items-center justify-center rounded-full font-bold",
    "disabled:opacity-55 disabled:pointer-events-none",
    VARIANTES[variant],
    MEDIDAS[size],
    block && "w-full",
    className,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  block = false,
  loading = false,
  className,
  children,
  disabled,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variante;
  size?: Medida;
  block?: boolean;
  /** Muestra el spinner y bloquea el botón. Evita el doble submit. */
  loading?: boolean;
}) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={buttonClasses({ variant, size, block, className })}
    >
      {loading && <Loader2 className="size-4 animate-spin shrink-0" />}
      {children}
    </button>
  );
}
