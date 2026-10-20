"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X } from "@/components/icons";
import { useModal } from "@/lib/use-modal";
import { cn } from "@/lib/utils";

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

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
  closeOnDrag = true,
  showClose = true,
  showHandle = true,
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
   * Dibuja la manija de arrastre arriba de la hoja. Se apaga cuando el
   * contenido llega hasta el borde de arriba —el aviso de la ruleta abre con
   * una banda naranja a sangre— porque la manija se mete antes que todo y
   * deja una franja blanca de 30px con las esquinas redondeadas en blanco,
   * que es justo lo que ese modal evitaba con bodyClassName="p-0".
   */
  showHandle?: boolean;
  /**
   * Tocar el fondo cierra. Se apaga cuando perder lo cargado dolería: en el
   * modal de opciones, rozar el fondo después de elegir tamaño y tres gustos
   * es la forma más rápida de que alguien abandone el pedido.
   */
  closeOnBackdrop?: boolean;
  /**
   * Arrastrar la hoja hacia abajo cierra. Se apaga por el mismo motivo que
   * `closeOnBackdrop`, y hay que apagarlo APARTE: son dos puertas distintas al
   * mismo accidente. El aumento de precios en bloque lo descubrió — tenía el
   * fondo bloqueado a propósito y el gesto lo dejaba tirar igual, con el
   * porcentaje y la categoría ya revisados contra la lista.
   *
   * Apagarlo también saca la manija: dibujarla es prometer un gesto, y una
   * manija que no arrastra es peor que ninguna.
   */
  closeOnDrag?: boolean;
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
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);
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

  if (!montado || !hydrated) return null;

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
      closeOnDrag={closeOnDrag}
      showClose={showClose}
      showHandle={showHandle}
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
  closeOnDrag,
  showClose,
  showHandle,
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
  closeOnDrag: boolean;
  showClose: boolean;
  showHandle: boolean;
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

  // ── Arrastrar la hoja para cerrarla ──
  //
  // Es el gesto que más rápido hace que una web se sienta una app en iPhone.
  // Sólo se puede arrastrar desde la manija de arriba, no desde cualquier
  // lado: el cuerpo de la hoja scrollea (el modal de opciones de La Reina
  // tiene cinco grupos) y competir con ese scroll es la forma segura de
  // romper el flujo de pedido. La manija es una franja de ancho completo, así
  // que como blanco no es chica.
  const [arrastre, setArrastre] = useState(0);
  const [arrastrando, setArrastrando] = useState(false);
  const inicioY = useRef(0);
  // El mismo dato que `arrastrando`, pero en un ref: los manejadores leen el
  // valor del render en el que se crearon, y el primer pointermove puede
  // llegar antes de que React vuelva a renderizar con el estado ya en true.
  // El estado se usa para pintar (la transición); el ref, para decidir.
  const arrastrandoRef = useRef(false);
  const sePuedeArrastrar = Boolean(onClose) && closeOnDrag;
  // Pasado este recorrido, soltar cierra. Abajo, la hoja vuelve a su lugar.
  const UMBRAL = 96;

  const alBajarDedo = (e: React.PointerEvent) => {
    // El encabezado también arrastra, pero sus botones no: sin esto, apoyar el
    // dedo en la X empezaba un arrastre y el toque se perdía.
    if ((e.target as HTMLElement).closest("button")) return;
    // Sólo en celular. En escritorio la hoja está centrada y arrastrarla hacia
    // abajo no significa nada; además, con el mouse el gesto competiría con
    // seleccionar el texto del título. Se consulta acá, en el momento del
    // gesto, y así no hace falta escuchar el resize.
    if (window.matchMedia("(min-width: 640px)").matches) return;
    inicioY.current = e.clientY;
    arrastrandoRef.current = true;
    setArrastrando(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const alMoverDedo = (e: React.PointerEvent) => {
    if (!arrastrandoRef.current) return;
    // Sólo hacia abajo: tironear para arriba no despega la hoja del borde.
    setArrastre(Math.max(0, e.clientY - inicioY.current));
  };
  const alSoltarDedo = () => {
    if (!arrastrandoRef.current) return;
    arrastrandoRef.current = false;
    setArrastrando(false);
    if (arrastre > UMBRAL && onClose) {
      // Se la manda fuera de pantalla y se avisa al mismo tiempo: el
      // envoltorio arranca su animación de salida y las dos van para abajo
      // juntas, en vez de que la hoja pegue un salto de vuelta al centro.
      setArrastre(window.innerHeight);
      onClose();
      return;
    }
    setArrastre(0);
  };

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
      {/* Envoltorio: lleva SOLO la animación de entrada y salida.
          Va separado del panel porque una animación CSS con `forwards` le gana
          en la cascada al `transform` en línea — si estuvieran en el mismo
          elemento, el arrastre no movería nada. Acá cada uno transforma lo
          suyo y se componen. */}
      <div
        className={cn(
          "w-full",
          size === "sm" ? "max-w-sm" : "max-w-md",
          saliendo ? "animate-slide-down" : "animate-slide-up",
        )}
        onAnimationEnd={(e) => {
          if (saliendo && e.target === e.currentTarget) onSalida();
        }}
      >
      <div
        ref={panelRef}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        style={{
          transform: arrastre ? `translateY(${arrastre}px)` : undefined,
          // Mientras el dedo manda no hay transición: la hoja tiene que ir
          // pegada al dedo. Al soltar sí, para que vuelva o se vaya suave.
          transition: arrastrando
            ? "none"
            : "transform 220ms cubic-bezier(0.23, 1, 0.32, 1)",
        }}
        className={cn(
          "bg-surface-container-lowest w-full shadow-floating outline-none",
          "flex flex-col max-h-[88vh]",
          "rounded-t-3xl sm:rounded-3xl",
          // El único padding del panel es el safe area: así se suma al de las
          // secciones de adentro en vez de pisarlo. En escritorio la hoja no
          // apoya contra ningún borde, y ahí env() vale 0 igual.
          "pb-[env(safe-area-inset-bottom)] sm:pb-0",
          className,
        )}
      >
        {/* Manija. Sólo en celular (en escritorio la hoja está centrada y
            arrastrarla para abajo no significa nada) y sólo si el modal se
            puede cerrar. aria-hidden porque para teclado y lector de pantalla
            ya están Escape y la X. */}
        {sePuedeArrastrar && showHandle && (
          <div
            aria-hidden="true"
            onPointerDown={alBajarDedo}
            onPointerMove={alMoverDedo}
            onPointerUp={alSoltarDedo}
            onPointerCancel={alSoltarDedo}
            // Sin esto el navegador interpreta el gesto como scroll de la
            // página y se lleva el arrastre puesto.
            style={{ touchAction: "none" }}
            // La franja mide ~30px aunque la barrita se vea de 4: lo que se
            // agarra con el dedo no puede ser del grosor de lo que se dibuja.
            className="sm:hidden shrink-0 flex justify-center pt-3 pb-3.5 cursor-grab active:cursor-grabbing"
          >
            <span className="h-1 w-10 rounded-full bg-outline-variant" />
          </div>
        )}
        {hayEncabezado && (
          <div
            // El encabezado arrastra igual que la manija: es la zona a la que
            // la mano va sola, y duplica el área del gesto sin robarle nada al
            // cuerpo, que es el que scrollea. Los botones de adentro quedan
            // exceptuados en alBajarDedo.
            onPointerDown={sePuedeArrastrar ? alBajarDedo : undefined}
            onPointerMove={sePuedeArrastrar ? alMoverDedo : undefined}
            onPointerUp={sePuedeArrastrar ? alSoltarDedo : undefined}
            onPointerCancel={sePuedeArrastrar ? alSoltarDedo : undefined}
            style={sePuedeArrastrar ? { touchAction: "none" } : undefined}
            className={cn(
              "flex items-start justify-between gap-3 px-5 pb-3 shrink-0",
              // Con manija arriba, el aire ya lo puso ella: sumarle los 20px
              // de siempre dejaba el título flotando lejos del borde. En
              // escritorio no hay manija, así que ahí se mantiene.
              sePuedeArrastrar ? "pt-1 sm:pt-5" : "pt-5",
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
    </div>
  );
}
