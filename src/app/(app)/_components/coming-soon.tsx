import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";

export function ComingSoon({ name }: { name: string | null }) {
  const greeting = name ? `¡Hola, ${name.split(" ")[0]}!` : "¡Hola!";
  return (
    <div className="min-h-dvh bg-background flex items-center justify-center px-4 py-12">
      <div className="bg-surface-container-lowest rounded-2xl p-8 max-w-md w-full shadow-card text-center">
        <div className="size-16 mx-auto rounded-full bg-primary-container/30 text-primary flex items-center justify-center mb-4 text-2xl">
          🛵
        </div>
        <h1 className="text-headline-lg font-bold mb-2">{greeting}</h1>
        <p className="text-body-md text-on-surface-variant mb-1">
          Piki está casi listo.
        </p>
        <p className="text-body-md text-on-surface-variant mb-6">
          Te avisamos por mail apenas abramos para que pidas el primer
          delivery.
        </p>
        <Link
          href="/"
          className="inline-block bg-primary text-on-primary font-bold px-5 py-3 rounded-full mb-3"
        >
          Volver al inicio
        </Link>
        <form action={logoutAction}>
          <button
            type="submit"
            className="text-body-sm text-on-surface-variant underline underline-offset-2"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}
