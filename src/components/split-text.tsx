"use client";

import { useEffect, useState } from "react";

/**
 * Anima un texto con caída letra por letra.
 * - SSR-safe: en el servidor muestra el texto estático sin animación.
 * - Respeta prefers-reduced-motion via globals.css.
 * - Soporta `\n` para saltos de línea dentro del texto animado.
 */
export function SplitText({
  text,
  className,
  charDelay = 38,
  startDelay = 0,
}: {
  text: string;
  className?: string;
  /** Milisegundos entre cada letra */
  charDelay?: number;
  /** Retraso inicial antes de la primera letra */
  startDelay?: number;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  // SSR / antes de hidratar: texto estático para evitar flash
  if (!mounted) {
    return (
      <span className={className}>
        {text.split("\n").map((line, li, arr) => (
          <span key={li}>
            {line}
            {li < arr.length - 1 && <br />}
          </span>
        ))}
      </span>
    );
  }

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
              animation: `letter-fall 260ms var(--ease-out) forwards`,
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
