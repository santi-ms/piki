import { cn } from "@/lib/utils";

/**
 * El chip de Piki: un filtro o una opción que se prende y se apaga.
 *
 * Los usan los filtros del inicio ("Solo abiertos", "Más rápidos"), los rubros
 * y las opciones del checkout (método de pago, horario). Estaban escritos a
 * mano en 7 lugares con 6 geometrías distintas — el del checkout, que vivía
 * ahí adentro como `PillButton`, tenía la letra un tercio más grande que
 * todos los demás.
 *
 * min-h-9 (36px) es el piso: un chip es más chico que un botón por naturaleza,
 * pero abajo de eso se vuelve difícil de acertar con el dedo.
 */
export function Chip({
  active = false,
  icon,
  className,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center gap-1.5 min-h-9 px-3.5 rounded-full",
        "text-label-md font-semibold whitespace-nowrap shrink-0 border",
        active
          ? "bg-primary text-on-primary border-primary"
          : "bg-surface-container-lowest text-on-surface-variant border-outline-variant",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}
