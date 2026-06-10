/**
 * Anima un texto con caída letra por letra.
 * - La animación es CSS puro: corre en el primer paint, sin esperar a
 *   hidratar y sin parpadeo (no hay swap estático → animado).
 * - Respeta prefers-reduced-motion via globals.css (las letras aparecen
 *   instantáneamente).
 * - Soporta `\n` para saltos de línea dentro del texto animado.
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
  return (
    <span className={className} aria-label={text}>
      {text.split("").map((char, i) => {
        if (char === "\n") return <br key={`br-${i}`} aria-hidden />;
        return (
          <span
            key={i}
            aria-hidden
            style={{
              display: "inline-block",
              opacity: 0,
              animation: `letter-fall ${duration}ms var(--ease-out) forwards`,
              animationDelay: `${startDelay + i * charDelay}ms`,
            }}
          >
            {char === " " ? " " : char}
          </span>
        );
      })}
    </span>
  );
}
