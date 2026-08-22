import type { ReactNode } from "react";

/**
 * El vacío que ocupa la pantalla entera: no hay nada que listar y tampoco
 * nada alrededor, así que en vez de una tarjeta con un mensaje conviene un
 * cartel grande con una salida.
 *
 * Estaba copiado en siete pantallas —perfil, pedidos (x2), favoritos (x2),
 * carrito y checkout— y las siete se habían ido separando al copiarse: el
 * círculo mide 24 en cinco y 20 en una, el ícono 11 o 10, el título
 * headline-lg o headline-md, el texto con o sin `max-w-xs`, y el botón sale
 * redondo en cinco y con esquinas en una. Ninguna de esas diferencias la
 * eligió nadie.
 *
 * El ícono se pasa como componente y no como elemento a propósito: así el
 * tamaño lo pone esta pieza y no cada pantalla, que es de donde venía la
 * mitad de la deriva.
 */
export function EmptyHero({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  /** El camino de salida. Casi siempre un <Link> con buttonClasses(). */
  action?: ReactNode;
}) {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center px-6 text-center animate-fade-up">
      <div className="size-24 rounded-full bg-primary/10 flex items-center justify-center mb-5">
        <Icon className="size-11 text-primary" />
      </div>
      <h1 className="text-headline-lg font-black text-on-surface mb-2">
        {title}
      </h1>
      <p className="text-body-md text-on-surface-variant mb-8 max-w-xs">
        {description}
      </p>
      {action}
    </div>
  );
}

export type EmptyStateProps = {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={`bg-surface-container-lowest rounded-2xl p-8 shadow-card text-center ${
        className ?? ""
      }`}
    >
      {icon ? (
        <div className="size-20 mx-auto rounded-full bg-surface-container-high flex items-center justify-center mb-4 text-on-surface-variant">
          {icon}
        </div>
      ) : null}
      <h2 className="text-headline-md font-bold text-on-surface mb-2">
        {title}
      </h2>
      {description ? (
        <p className="text-body-md text-on-surface-variant mb-4 max-w-sm mx-auto">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
