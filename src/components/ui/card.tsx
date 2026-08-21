import { cn } from "@/lib/utils";

/**
 * La tarjeta de Piki: superficie blanca, esquinas redondeadas y sombra suave.
 *
 * Estaba escrita a mano en 44 lugares con cuatro paddings distintos (p-4, p-5,
 * p-6 y algunas con px/py partidos). La versión con título ya existía adentro
 * de checkout-form.tsx bajo el nombre `Section`: esto es esa misma pieza,
 * sacada del archivo de 1418 líneas para que la use toda la app.
 *
 * `pad="none"` es para las tarjetas que llevan una foto pegada al borde, como
 * la de un comercio: ahí el padding lo pone el contenido de adentro.
 */
export function Card({
  title,
  pad = "md",
  delay,
  className,
  children,
  style,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & {
  title?: string;
  pad?: "none" | "sm" | "md";
  /**
   * Milisegundos de espera antes de que la tarjeta entre desde abajo. Es
   * opcional a propósito: una tarjeta suelta no tiene por qué animarse, pero
   * una columna de tarjetas que entran escalonadas (el checkout) se lee como
   * "la pantalla se está armando" en vez de aparecer de golpe.
   */
  delay?: number;
}) {
  return (
    <div
      {...props}
      style={delay !== undefined ? { ...style, animationDelay: `${delay}ms` } : style}
      className={cn(
        "bg-surface-container-lowest rounded-2xl shadow-card",
        pad === "md" && "p-5",
        pad === "sm" && "p-4",
        delay !== undefined && "animate-slide-up",
        className,
      )}
    >
      {title && (
        <h2 className="text-body-md font-bold text-on-surface mb-3">{title}</h2>
      )}
      {children}
    </div>
  );
}
