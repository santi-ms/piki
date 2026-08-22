"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/icons";
import { useModal } from "@/lib/use-modal";
import { cn } from "@/lib/utils";

/**
 * El modal de Piki: hoja desde abajo en el celular, tarjeta centrada en
 * escritorio.
 *
 * Había doce escritos a mano y cada uno resolvía una parte distinta del
 * problema. `useModal` ya había unificado el comportamiento de teclado y el
 * bloqueo del scroll, pero sólo lo usaban cuatro; el resto seguía suelto, y
 * ninguno de los doce tenía las tres cosas que arregla esta pieza:
 *
 *  1. Portal al <body>. Un `position: fixed` deja de medirse contra la
 *     pantalla si CUALQUIER ancestro tiene transform — y media app está
 *     envuelta en `animate-fade-up`, que termina en translateY(0) y con
 *     `forwards` deja ese transform puesto para siempre. El modal de opciones
 *     ya se había roto así (02/08: aparecía intercalado adentro de la lista
 *     del menú) y se arregló solo para él. Acá vale para todos.
 *
 *  2. Animación de salida. Entraban animados y se iban en un frame. Ninguna
 *     app nativa cierra así, y es de las cosas que más rápido delatan que
 *     abajo hay una web.
 *
 *  3. Safe area de iPhone. La hoja apoya contra el borde de abajo, o sea
 *     justo donde está la barra del home indicator: el último botón del modal
 *     quedaba parcialmente tapado en todos los iPhone con notch.
 *
 * Sin `onClose` el modal no se puede cerrar: no dibuja la X, ignora el fondo y
 * no escucha Escape. Es el caso del selector de ciudad, que es obligatorio
 * responder antes de seguir.
 */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  label,
  size = "sm",
  closeOnBackdrop = true,
  showClose = true,
  footer,
  className,
  bodyClassName,
  children,
}: {
  open: boolean;
  /** Ausente = modal obligatorio: sin X, sin Escape, sin cerrar por el fondo. */
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  /**
   * Nombre para lectores de pantalla cuando el modal no lleva `title` visible.
   * Si hay `title` no hace falta: se usa ese.
   */
  label?: string;
  size?: "sm" | "md";
  /**
   * Dibuja la X arriba a la derecha. Se apaga en los diálogos de confirmación,
   * donde el contenido ya está centrado y los dos caminos —"Cancelar" y la
   * acción— son botones grandes: una X ahí es una tercera salida de más.
   * Escape y el fondo siguen cerrando igual.
   */
  showClose?: boolean;
  /**
   * Tocar el fondo cierra. Se apaga cuando perder lo cargado dolería: en el
   * modal de opciones, rozar el fondo después de elegir tamaño y tres gustos
   * es la forma más rápida de que alguien abandone el pedido.
   */
  closeOnBackdrop?: boolean;
  footer?: React.ReactNode;
  className?: string;
  /**
   * Reemplaza el padding del cuerpo. Sirve para el contenido que va de borde a
   * borde: una foto, o la banda naranja del aviso de la ruleta.
   */
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  // `montado` es lo que hay en el DOM; `open` es lo que quiere el que llama.
  // Se separan sólo para que la salida se pueda animar: cuando open pasa a
  // false el modal sigue montado hasta que la animación termina.
  const [montado, setMontado] = useState(open);
  // Ajuste durante el render (el patrón que documenta React para estado
  // derivado de props): en un efecto llegaría un frame tarde y el modal
  // aparecería recién después de pintar.
  if (open && !montado) setMontado(true);

  // Red de seguridad. Lo normal es que desmonte `onAnimationEnd`; esto cubre
  // el caso de que ese evento no llegue —el panel se ocultó, la pestaña estaba
  // en segundo plano— para que no quede un modal invisible bloqueando el
  // scroll de la página.
  useEffect(() => {
    if (open || !montado) return;
    const t = setTimeout(() => setMontado(false), 400);
    return () => clearTimeout(t);
  }, [open, montado]);

  if (!montado || typeof document === "undefined") return null;

  return createPortal(
    <ModalContent
      saliendo={!open}
      onSalida={() => setMontado(false)}
      onClose={onClose}
      title={title}
      subtitle={subtitle}
      label={label}
      size={size}
      closeOnBackdrop={closeOnBackdrop}
      showClose={showClose}
      footer={footer}
      className={className}
      bodyClassName={bodyClassName}
    >
      {children}
    </ModalContent>,
    document.body,
  );
}

function ModalContent({
  saliendo,
  onSalida,
  onClose,
  title,
  subtitle,
  label,
  size,
  closeOnBackdrop,
  showClose,
  footer,
  className,
  bodyClassName,
  children,
}: {
  saliendo: boolean;
  onSalida: () => void;
  onClose?: () => void;
  title?: string;
  subtitle?: string;
  label?: string;
  size: "sm" | "md";
  closeOnBackdrop: boolean;
  showClose: boolean;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}) {
  // useModal necesita una función siempre; sin onClose el modal es obligatorio
  // y Escape no tiene que hacer nada.
  const panelRef = useModal(onClose ?? (() => {}));
  const cerrarConX = onClose && showClose;
  const hayEncabezado = Boolean(title || cerrarConX);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-end sm:items-center justify-center",
        "bg-black/50 backdrop-blur-sm sm:p-4",
        saliendo ? "animate-fade-out" : "animate-fade-in",
      )}
      onClick={() => {
        if (onClose && closeOnBackdrop) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title ?? label}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        // El animationend del panel es el que desmonta. Se ignora el de los
        // hijos (una tarjeta con animate-fade-up adentro también dispara el
        // evento y burbujea hasta acá).
        onAnimationEnd={(e) => {
          if (saliendo && e.target === e.currentTarget) onSalida();
        }}
        className={cn(
          "bg-surface-container-lowest w-full shadow-floating outline-none",
          "flex flex-col max-h-[88vh]",
          "rounded-t-3xl sm:rounded-3xl",
          // El único padding del panel es el safe area: así se suma al de las
          // secciones de adentro en vez de pisarlo. En escritorio la hoja no
          // apoya contra ningún borde, y ahí env() vale 0 igual.
          "pb-[env(safe-area-inset-bottom)] sm:pb-0",
          size === "sm" ? "max-w-sm" : "max-w-md",
          saliendo ? "animate-slide-down" : "animate-slide-up",
          className,
        )}
      >
        {hayEncabezado && (
          <div
            className={cn(
              "flex items-start justify-between gap-3 px-5 pt-5 pb-3 shrink-0",
              // Con título hay una línea abajo, porque el cuerpo scrollea y sin
              // ella el contenido se desliza pegado al título. Cuando el
              // encabezado es sólo la X no hace falta: no hay nada de qué
              // separarla.
              title && "border-b border-outline-variant/40",
            )}
          >
            <div className="min-w-0">
              {title && (
                <h2 className="text-headline-md font-black text-on-surface leading-tight">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="text-body-sm text-on-surface-variant mt-0.5">
                  {subtitle}
                </p>
              )}
            </div>
            {cerrarConX && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar"
                // size-11 y no size-9: la X es el único modo de salir de un
                // modal obligado y estaba 8px por debajo del mínimo táctil.
                className="shrink-0 size-11 -mr-1.5 -mt-1.5 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant piki-pressable"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
        )}

        <div
          className={cn(
            "flex-1 overflow-y-auto px-5",
            // Con título el cuerpo arranca separado de la línea; sin título el
            // encabezado ya dejó su aire arriba.
            title ? "py-4" : hayEncabezado ? "pb-5" : "py-5",
            bodyClassName,
          )}
        >
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-5 py-4 border-t border-outline-variant/40">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
