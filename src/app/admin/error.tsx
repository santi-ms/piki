"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";

export default function AdminSectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin (comercio) error", error);
  }, [error]);

  return (
    <div className="px-4 md:px-8 py-10 max-w-xl mx-auto">
      <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
        <div className="size-14 mx-auto rounded-full bg-error-container flex items-center justify-center mb-3 text-on-error-container text-2xl font-black">
          !
        </div>
        <h1 className="text-headline-md font-bold mb-2">
          Algo salió mal en el panel
        </h1>
        <p className="text-body-md text-on-surface-variant mb-4">
          Reintentá la acción. Si el problema persiste, escribinos a soporte.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <Button type="button" onClick={reset}>
            Reintentar
          </Button>
          {/* La secundaria de siempre es blanca, y esta tarjeta también: sin el
              gris quedaría un botón que se confunde con el fondo. */}
          <Link
            href="/admin"
            className={buttonClasses({
              variant: "secondary",
              className: "bg-surface-container",
            })}
          >
            Ir al panel
          </Link>
        </div>
        {error.digest ? (
          <p className="text-label-md text-on-surface-variant mt-3">
            Código: {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
