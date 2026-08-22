import Link from "next/link";
import { ArrowLeft } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * El encabezado de una pantalla interna: flecha para volver, título y, si
 * hace falta, una línea de contexto abajo.
 *
 * Estaba escrito a mano en seis pantallas —carrito, checkout, detalle de
 * pedido, direcciones, editar perfil y soporte— con el mismo bloque copiado
 * carácter por carácter. Dos cosas que se arreglan al unificarlo:
 *
 *  · La flecha medía 40px en las seis. El mínimo táctil es 44, y es el
 *    control que más se usa de toda la app: es el modo de salir de cualquier
 *    pantalla que no sea una de las cuatro de la barra de abajo.
 *
 *  · El detalle del pedido era la única sin <h1>: mostraba "Pedido #A1B2C3"
 *    dentro de un <p>, así que para un lector de pantalla esa pantalla no
 *    tenía título. Ahora es el mismo título que en el resto.
 */
export function PageHeader({
  backHref,
  backLabel = "Volver",
  title,
  subtitle,
  action,
  className,
}: {
  /** Sin destino no se dibuja la flecha (pantallas raíz como Favoritos). */
  backHref?: string;
  backLabel?: string;
  title: string;
  /**
   * Un string sale gris y apagado; un nodo se dibuja tal cual, que es como
   * el carrito y el checkout ponen el nombre del comercio como link.
   */
  subtitle?: React.ReactNode;
  /** Acción al extremo derecho, por ejemplo "Vaciar" en el carrito. */
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("flex items-center gap-3 mb-5 animate-fade-up", className)}
    >
      {backHref && (
        <Link
          href={backHref}
          aria-label={backLabel}
          className="size-11 rounded-full bg-surface-container flex items-center justify-center shrink-0 piki-pressable"
        >
          <ArrowLeft className="size-5 text-on-surface" />
        </Link>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="text-headline-md font-black text-on-surface leading-tight truncate">
          {title}
        </h1>
        {typeof subtitle === "string" ? (
          <p className="text-label-md text-on-surface-variant truncate">
            {subtitle}
          </p>
        ) : (
          subtitle
        )}
      </div>
      {action}
    </div>
  );
}
