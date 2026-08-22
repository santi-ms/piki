"use client";

import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
import { Gift, X } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

const VISTO_KEY = "piki:ruleta-viernes-visto";
// La misma clave que usa WelcomeScreen. Si todavía no está puesta, esa
// pantalla va a aparecer en este mismo render, y dos modales apilados no los
// lee nadie: el aviso de la ruleta espera al próximo ingreso, que en un
// viernes va a llegar igual.
const BIENVENIDA_KEY = "piki-welcomed-v1";

const listeners = new Set<() => void>();
let cerradoAhora = false;

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

// La fecha en hora argentina, que es la que usa wheel_status para decidir qué
// día es. Con la fecha del dispositivo, alguien de viaje vería el aviso el
// jueves a la noche y la ruleta le diría que todavía no.
function hoyArgentina() {
  return new Date().toLocaleDateString("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
}

function debeMostrar(): boolean {
  if (cerradoAhora) return false;
  try {
    if (!localStorage.getItem(BIENVENIDA_KEY)) return false;
    // Una vez por viernes: guardamos la fecha, no un booleano, así el próximo
    // viernes vuelve solo sin necesidad de limpiar nada.
    return localStorage.getItem(VISTO_KEY) !== hoyArgentina();
  } catch {
    return true;
  }
}

/**
 * Avisa que hay un giro gratis en la ruleta.
 *
 * `disponible` lo calcula el servidor con wheel_status: ya contempla que sea
 * viernes en hora argentina y que la persona no haya girado esta semana. O
 * sea que apenas gira, el aviso desaparece solo sin tener que avisarle nada
 * desde acá.
 */
export function RuletaViernesAviso({ disponible }: { disponible: boolean }) {
  const mostrar = useSyncExternalStore(subscribe, debeMostrar, () => false);

  const cerrar = useCallback(() => {
    cerradoAhora = true;
    try {
      localStorage.setItem(VISTO_KEY, hoyArgentina());
    } catch {
      // Sin storage no se recuerda entre recargas, pero al menos se cierra.
    }
    for (const onChange of listeners) onChange();
  }, []);

  if (!disponible || !mostrar) return null;

  return (
    <Modal
      open
      onClose={cerrar}
      label="Tenés un giro gratis"
      // La X propia va sobre la banda naranja, donde se ve blanca sobre el
      // color; la del encabezado normal quedaría sobre el fondo blanco de más
      // abajo. Por eso el cuerpo también va sin padding: la banda tiene que
      // llegar a los dos bordes.
      showClose={false}
      // Sin manija: se mete antes que todo y le deja a la banda naranja una
      // franja blanca de 30px arriba, con las esquinas redondeadas en blanco.
      // Justo lo que el bodyClassName="p-0" está para evitar.
      showHandle={false}
      bodyClassName="p-0"
      className="overflow-hidden"
    >
      <div className="relative bg-primary px-6 pt-8 pb-7 text-on-primary text-center">
        <button
          type="button"
          onClick={cerrar}
          aria-label="Cerrar"
          className="absolute top-3 right-3 size-11 rounded-full bg-on-primary/10 flex items-center justify-center hover:bg-on-primary/20 transition-colors piki-pressable"
        >
          <X className="size-4" />
        </button>
        <div className="size-16 rounded-full bg-on-primary/15 flex items-center justify-center mx-auto mb-4">
          <Gift className="size-8" />
        </div>
        <p className="text-label-md font-semibold opacity-80 mb-1">
          Es viernes
        </p>
        <h2 className="text-headline-lg font-black leading-tight">
          Tenés un giro gratis
        </h2>
      </div>

      <div className="px-6 pt-5 pb-6 text-center">
        {/* Dos precisiones que no son adorno. "O el envío gratis" porque es
            uno de los cinco premios de la rueda, y prometer sólo descuentos
            dejaría a uno de cada siete girando para algo que no se anunció.
            Y el vencimiento porque el cupón del viernes muere a la
            medianoche de ese mismo día (ver wheel_spin): decir "tu próximo
            pedido" invitaba a guardarlo hasta que se venciera. */}
        <p className="text-body-md text-on-surface-variant">
          Girá y llevate un descuento o el envío gratis. Lo podés usar hoy hasta
          las 12 de la noche.
        </p>
        <Link
          href="/ruleta"
          onClick={cerrar}
          className={buttonClasses({
            size: "lg",
            block: true,
            className: "mt-5",
          })}
        >
          Girar la ruleta
        </Link>
        <button
          type="button"
          onClick={cerrar}
          className="mt-3 min-h-11 px-4 text-label-lg font-semibold text-on-surface-variant"
        >
          Ahora no
        </button>
      </div>
    </Modal>
  );
}
