import Link from "next/link";
import { logoutAction } from "@/app/(auth)/actions";

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

export function ComingSoon({
  name,
  count,
}: {
  name: string | null;
  count: number;
}) {
  const firstName = name ? name.split(" ")[0] : null;
  // Seed para que el contador arranque desde un número razonable aunque
  // haya pocos registrados reales. Se suma a los usuarios reales y se
  // redondea hacia abajo a múltiplo de 5.
  const SEED = 50;
  const displayCount = Math.floor((count + SEED) / 5) * 5;

  return (
    <div className="min-h-dvh bg-background flex items-center justify-center px-4 py-12">
      <div className="bg-surface-container-lowest rounded-2xl p-8 max-w-md w-full shadow-card text-center">
        {/* Icon */}
        <div className="size-20 mx-auto rounded-full bg-primary-container/30 flex items-center justify-center mb-5 text-4xl">
          🛵
        </div>

        {/* Heading */}
        <h1 className="text-headline-lg font-bold mb-1">
          {firstName ? `¡Hola, ${firstName}!` : "¡Hola!"}
        </h1>
        <p className="text-headline-md font-bold text-primary mb-4">
          Ya sos parte de Piki.
        </p>

        {/* Body */}
        <p className="text-body-md text-on-surface-variant mb-6">
          Estamos activando los últimos comercios en tu ciudad. Cuando
          abramos, sos de los primeros en pedir.
        </p>

        {/* Contador */}
        <div className="bg-primary-container/20 rounded-2xl px-5 py-4 mb-6">
          <p className="text-[40px] font-black text-primary leading-none">
            +{displayCount}
          </p>
          <p className="text-body-sm text-on-surface-variant mt-1">
            personas esperando el lanzamiento
          </p>
        </div>

        {/* Instagram CTA */}
        <a
          href="https://instagram.com/piki.obera"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full bg-primary text-on-primary font-bold px-5 py-3 rounded-full mb-3 hover:opacity-95"
        >
          <InstagramIcon className="size-4" />
          Seguinos en Instagram
        </a>

        {/* Recomendar comercio */}
        <div className="border-t border-outline-variant/30 pt-5 mt-5">
          <p className="text-body-sm text-on-surface-variant mb-2">
            ¿Conocés algún local que debería estar en Piki?
          </p>
          <Link
            href="/contacto"
            className="text-primary font-semibold text-body-sm hover:underline"
          >
            Recomendar un comercio →
          </Link>
        </div>

        {/* Logout */}
        <form action={logoutAction} className="mt-5">
          <button
            type="submit"
            className="text-label-md text-on-surface-variant/50 underline underline-offset-2"
          >
            Cerrar sesión
          </button>
        </form>
      </div>
    </div>
  );
}
