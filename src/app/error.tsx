"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GenericError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface to whatever monitoring is hooked up later. For now, just log.
    console.error("App error", error);
  }, [error]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4">
      <div className="bg-surface-container-lowest rounded-2xl p-8 shadow-card max-w-md w-full text-center">
        <div className="size-16 mx-auto rounded-full bg-error-container flex items-center justify-center mb-4 text-on-error-container text-3xl font-black">
          !
        </div>
        <h1 className="text-headline-lg font-bold mb-2">
          Algo se rompió de este lado
        </h1>
        <p className="text-body-md text-on-surface-variant mb-5">
          Ya nos enteramos. Probá refrescar la página; si sigue fallando,
          contanos.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <button
            type="button"
            onClick={reset}
            className="bg-primary text-on-primary font-bold px-5 py-3 rounded-full"
          >
            Reintentar
          </button>
          <Link
            href="/"
            className="bg-surface-container text-on-surface font-semibold px-5 py-3 rounded-full"
          >
            Volver al inicio
          </Link>
        </div>
        {error.digest ? (
          <p className="text-label-md text-on-surface-variant mt-4">
            Código: {error.digest}
          </p>
        ) : null}
      </div>
    </div>
  );
}
