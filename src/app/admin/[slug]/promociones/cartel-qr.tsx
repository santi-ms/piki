"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { Printer, Share2, Copy } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";

type Props = {
  nombre: string;
  url: string;
  /** El `d` del <path> con el dibujo del QR, calculado en el servidor. */
  qrD: string;
  /** Cuántos módulos de lado tiene la cuadrícula. */
  qrModulos: number;
};

/**
 * El dibujo del QR.
 *
 * El viewBox arranca en -4 para dejar la "zona de silencio" que pide el
 * estándar: sin ese margen blanco alrededor, muchas cámaras no lo enganchan
 * aunque el dibujo esté perfecto.
 */
function QR({ d, modulos, className }: { d: string; modulos: number; className?: string }) {
  const lado = modulos + 8;
  return (
    <svg
      viewBox={`-4 -4 ${lado} ${lado}`}
      className={className}
      // Los módulos son cuadrados de 1x1 en una grilla: sin esto el navegador
      // los antialiasea y el QR sale con los bordes lavados en papel.
      shapeRendering="crispEdges"
      role="img"
      aria-label="Código QR del comercio"
    >
      <rect x={-4} y={-4} width={lado} height={lado} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** La hoja tal cual sale impresa. Blanco y negro fijos: es papel, no pantalla. */
function Hoja({ nombre, url, qrD, qrModulos }: Props) {
  return (
    <div className="cartel">
      <p className="cartel-marca">Piki</p>
      <p className="cartel-bajada">Pedí y te lo llevamos</p>
      <QR d={qrD} modulos={qrModulos} className="cartel-qr" />
      <p className="cartel-nombre">{nombre}</p>
      <p className="cartel-instruccion">Escaneá con la cámara del celular</p>
      <p className="cartel-url">{url.replace(/^https?:\/\//, "")}</p>
    </div>
  );
}

export function CartelQR(props: Props) {
  // No hace falta un flag de "ya montó" para tocar document.body: `imprimiendo`
  // arranca en false y sólo lo enciende un click, que pasa únicamente en el
  // cliente. Mientras se renderiza en el servidor el portal es null y nadie
  // mira el DOM. (Mismo razonamiento que useComandaPrint.)
  const [imprimiendo, setImprimiendo] = useState(false);

  useEffect(() => {
    if (!imprimiendo) return;

    document.body.classList.add("piki-imprimiendo-cartel");
    let listo = false;
    const terminar = () => {
      if (listo) return;
      listo = true;
      document.body.classList.remove("piki-imprimiendo-cartel");
      setImprimiendo(false);
    };

    // Dos frames antes de llamar a print(), igual que la comanda: con uno solo
    // Chrome llegó a mandar la hoja en blanco.
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        window.addEventListener("afterprint", terminar, { once: true });
        try {
          window.print();
        } finally {
          setTimeout(terminar, 500);
        }
      }),
    );

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("afterprint", terminar);
      document.body.classList.remove("piki-imprimiendo-cartel");
    };
  }, [imprimiendo]);

  const compartir = async () => {
    // En el teléfono abre la hoja nativa de compartir (WhatsApp, Instagram).
    // En escritorio casi nunca existe, así que ahí copiamos y avisamos: es
    // preferible a un botón que no hace nada.
    try {
      if (navigator.share) {
        await navigator.share({
          title: props.nombre,
          text: `Pedí en ${props.nombre} por Piki`,
          url: props.url,
        });
        return;
      }
    } catch {
      // Cancelar la hoja de compartir tira una excepción. No es un error.
      return;
    }
    copiar();
  };

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(props.url);
      toast.success("Link copiado");
    } catch {
      toast.error("No se pudo copiar. El link está abajo del código.");
    }
  };

  return (
    <>
      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <h2 className="text-headline-md font-semibold mb-1">Tu cartel</h2>
        <p className="text-body-sm text-on-surface-variant mb-4">
          Imprimilo y pegalo en el mostrador. Quien lo escanea entra derecho a
          tu carta.
        </p>

        {/* La vista previa es la misma hoja, encogida. Así lo que se ve es lo
            que sale por la impresora, sin sorpresas. */}
        <div className="flex justify-center">
          <div className="cartel-preview">
            <Hoja {...props} />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2 mt-5">
          <button
            type="button"
            onClick={() => setImprimiendo(true)}
            disabled={imprimiendo}
            className={buttonClasses({ size: "lg", className: "flex-1" })}
          >
            <Printer className="size-5" />
            {imprimiendo ? "Preparando…" : "Imprimir"}
          </button>
          <button
            type="button"
            onClick={compartir}
            className={buttonClasses({
              variant: "secondary",
              size: "lg",
              className: "flex-1",
            })}
          >
            <Share2 className="size-5" />
            Compartir link
          </button>
          <button
            type="button"
            onClick={copiar}
            aria-label="Copiar link"
            className={buttonClasses({
              variant: "secondary",
              size: "lg",
              className: "sm:w-14 sm:shrink-0",
            })}
          >
            <Copy className="size-5" />
            <span className="sm:hidden">Copiar link</span>
          </button>
        </div>
      </div>

      {/* El portal cuelga de <body> porque la regla de impresión esconde
          `body > *:not(#cartel-print-portal)`: adentro del panel, el que se
          ocultaría sería el contenedor, y se llevaría puesto el cartel. */}
      {imprimiendo
        ? createPortal(
            <div id="cartel-print-portal">
              <Hoja {...props} />
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
