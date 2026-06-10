import Link from "next/link";
import { Gift } from "@/components/icons";

// El sorteo de lanzamiento corre hasta el 19/6/2026 23:59 (hora Argentina).
// Pasada esa fecha el banner se oculta solo: no queda una promo muerta en la
// home sin que nadie tenga que acordarse de bajarla.
const SORTEO_END = new Date("2026-06-19T23:59:00-03:00").getTime();

export function SorteoBanner() {
  if (Date.now() > SORTEO_END) return null;
  return (
    <div className="px-4 md:px-12 mb-6">
      <Link
        href="/sorteo"
        className="group block relative overflow-hidden rounded-2xl p-5 text-on-primary shadow-floating"
        style={{ background: "linear-gradient(135deg, #f06020 0%, #d94f08 100%)" }}
      >
        <div className="flex items-center gap-4">
          <div className="size-12 rounded-full bg-white/20 flex items-center justify-center shrink-0">
            <Gift className="size-6" />
          </div>
          <div className="min-w-0">
            <p className="text-label-md font-semibold text-on-primary/80 uppercase tracking-wide">
              Sorteo de lanzamiento
            </p>
            <p className="text-headline-md font-black leading-tight">
              Ganá $150.000
            </p>
            <p className="text-body-sm text-on-primary/90 mt-0.5">
              Participá por Instagram · hasta el 19/6
            </p>
          </div>
          <span
            className="ml-auto text-2xl shrink-0 transition-transform group-hover:translate-x-0.5"
            aria-hidden
          >
            →
          </span>
        </div>
      </Link>
    </div>
  );
}
