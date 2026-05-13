"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function AdminPikiSectionError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Admin Piki error", error);
  }, [error]);

  return (
    <div className="px-4 md:px-8 py-10 max-w-xl mx-auto">
      <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
        <div className="size-14 mx-auto rounded-full bg-error-container flex items-center justify-center mb-3 text-on-error-container text-2xl font-black">
          !
        </div>
        <h1 className="text-headline-md font-bold mb-2">
          Error en el panel admin
        </h1>
        <p className="text-body-md text-on-surface-variant mb-4">
          Reintentá la operación. Si el problema sigue, revisá los logs.
        </p>
        <div className="flex flex-col sm:flex-row gap-2 justify-center">
          <button
            type="button"
            onClick={reset}
            className="bg-primary text-on-primary font-bold px-5 py-2.5 rounded-full text-body-sm"
          >
            Reintentar
          </button>
          <Link
            href="/admin-piki"
            className="bg-surface-container text-on-surface font-semibold px-5 py-2.5 rounded-full text-body-sm"
          >
            Volver al panel admin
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
