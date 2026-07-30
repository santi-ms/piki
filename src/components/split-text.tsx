import { Fragment } from "react";

/**
 * Anima un texto con caída letra por letra.
 * - La animación es CSS puro: corre en el primer paint, sin esperar a
 *   hidratar y sin parpadeo (no hay swap estático → animado).
 * - Respeta prefers-reduced-motion via globals.css (las letras aparecen
 *   instantáneamente).
 * - Soporta `\n` para saltos de línea dentro del texto animado.
 *
 * Las letras van agrupadas por palabra a propósito. Cada letra es un
 * `inline-block`, y entre dos inline-block el navegador puede cortar la línea:
 * el titular más grande del sitio se partía a mitad de palabra en pantallas
 * angostas ("¿Qué pedi / mos hoy?"). Envolviendo cada palabra en su propio
 * inline-block, el corte sólo puede caer en los espacios, que es donde va.
 */
export function SplitText({
  text,
  className,
  charDelay = 55,
  startDelay = 0,
  duration = 420,
}: {
  text: string;
  className?: string;
  /** Milisegundos entre cada letra */
  charDelay?: number;
  /** Retraso inicial antes de la primera letra */
  startDelay?: number;
  /** Duración de la caída de cada letra */
  duration?: number;
}) {
  // Índice global de caracteres: el retraso tiene que seguir corriendo entre
  // palabras y entre líneas, no reiniciarse en cada una.
  let i = 0;

  return (
    <span className={className} aria-label={text}>
      {text.split("\n").map((linea, li) => (
        <Fragment key={`l-${li}`}>
          {li > 0 && <br aria-hidden />}
          {linea.split(" ").map((palabra, wi) => {
            // El espacio va FUERA del bloque de la palabra: es el único punto
            // donde queremos permitir el corte de línea.
            const conEspacio = wi > 0;
            if (conEspacio) i++;
            return (
              <Fragment key={`w-${li}-${wi}`}>
                {conEspacio ? " " : null}
                <span aria-hidden style={{ display: "inline-block" }}>
                  {[...palabra].map((char) => {
                    const delay = startDelay + i++ * charDelay;
                    return (
                      <span
                        key={delay}
                        style={{
                          display: "inline-block",
                          opacity: 0,
                          animation: `letter-fall ${duration}ms var(--ease-out) forwards`,
                          animationDelay: `${delay}ms`,
                        }}
                      >
                        {char}
                      </span>
                    );
                  })}
                </span>
              </Fragment>
            );
          })}
        </Fragment>
      ))}
    </span>
  );
}
