import Link from "next/link";
import Image from "next/image";
import { Star, Clock, Bike } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import { FavoriteButton } from "@/app/(app)/favoritos/favorite-button";
import { cn } from "@/lib/utils";
import { proximoHorario, type FranjaHoraria } from "@/lib/horario";

type BusinessCardProps = {
  slug: string;
  name: string;
  coverUrl?: string | null;
  logoUrl?: string | null;
  category?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number | null;
  prepTimeMin?: number | null;
  minOrderAmount?: number | null;
  isOpen?: boolean;
  preLaunch?: boolean;
  businessId?: string;
  isFavorite?: boolean;
  listIndex?: number;
  /** El comercio solo acepta Mercado Pago (no efectivo) → badge rojo. */
  mpOnly?: boolean;
  /** Horario semanal — habilita "Hasta las 00:30" / "Cerrado · abre 19:00". */
  hours?: FranjaHoraria[] | null;
  /** Trabaja solo por encargo: toma pedidos en su horario y entrega después. */
  soloEncargo?: boolean;
  /** "HH:MM" desde la que entrega, si es por encargo. */
  entregaDesde?: string | null;
};

export function BusinessCard({
  slug,
  name,
  coverUrl,
  logoUrl,
  category,
  ratingAvg,
  ratingCount,
  prepTimeMin,
  minOrderAmount,
  isOpen = true,
  preLaunch = false,
  businessId,
  isFavorite,
  listIndex = 0,
  mpOnly = false,
  hours = null,
  soloEncargo = false,
  entregaDesde = null,
}: BusinessCardProps) {
  // "¿Llego a pedir?" — la pregunta que abierto/cerrado solo no contesta.
  // Para un comercio pre-launch no aplica: todavía no se le puede pedir nada.
  const horario = preLaunch ? null : proximoHorario(hours, isOpen);

  return (
    <div
      className={cn(
        "piki-business-card group relative bg-surface-container-lowest",
        "sm:rounded-2xl sm:shadow-card sm:overflow-hidden",
        "animate-fade-up",
      )}
      // Math.min(idx, 6): el escalonado se capa a los primeros 7 elementos.
      // Sin tope, un catálogo de 200 productos deja al último entrando a los
      // 10 segundos con opacity 0, o sea filas en blanco mientras la persona
      // ya está mirando. Del octavo en adelante entran todos juntos, que
      // además es lo correcto: ya están abajo del pliegue y nadie los ve
      // aparecer. Los primeros 7 escalonan en 280ms, que es lo que el ojo lee
      // como "la lista se está armando".
      style={{ animationDelay: `${Math.min(listIndex, 6) * 40}ms` }}
    >
      <Link href={`/comercio/${slug}`} className="block">
        {/* Foto — ancho completo */}
        <div className="relative aspect-[16/8] sm:aspect-[16/9] bg-surface-container-high overflow-hidden sm:rounded-t-2xl">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={name}
              fill
              sizes="(min-width:1024px) 33vw, (min-width:640px) 50vw, 100vw"
              className="piki-business-card-img object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-primary/20 to-primary/5 flex items-center justify-center">
              <span className="text-headline-xl font-black text-primary/30">
                {name[0]}
              </span>
            </div>
          )}

          {/* Overlay cerrado / próximamente. El cerrado dice cuándo vuelve
              cuando el horario lo respalda: "Cerrado" solo deja al cliente
              adivinando si le conviene esperar o buscar otro. */}
          {(!isOpen || preLaunch) && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <span className="bg-black/70 text-white text-body-sm font-bold px-4 py-1.5 rounded-full backdrop-blur-sm">
                {preLaunch
                  ? "Próximamente"
                  : horario?.tipo === "abre"
                    ? `Cerrado · abre ${horario.hora}`
                    : horario?.tipo === "abre-manana"
                      ? `Cerrado · abre mañana ${horario.hora}`
                      : "Cerrado"}
              </span>
            </div>
          )}
        </div>

        {/* Info row — estilo PedidosYa */}
        <div className="flex items-start gap-3 px-4 py-3.5">
          {/* Logo del comercio (si existe) */}
          {logoUrl ? (
            <div className="relative size-12 rounded-xl overflow-hidden shrink-0 bg-surface-container border border-outline-variant/60 shadow-card mt-0.5">
              <Image
                src={logoUrl}
                alt={`Logo ${name}`}
                fill
                sizes="48px"
                className="object-cover"
              />
            </div>
          ) : null}

          {/* Datos */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-0.5">
              <h3 className="text-body-md font-bold text-on-surface line-clamp-1 flex-1">
                {name}
              </h3>
              {ratingAvg ? (
                <span className="flex items-center gap-1 shrink-0 text-label-md font-bold text-on-surface">
                  <Star className="size-3.5 fill-amber-400 text-amber-400" />
                  {Number(ratingAvg).toFixed(1)}
                  {ratingCount ? (
                    <span className="text-on-surface-variant font-normal">
                      ({ratingCount})
                    </span>
                  ) : null}
                </span>
              ) : null}
            </div>

            {category && (
              <p className="text-label-md text-on-surface-variant mb-1.5">
                {category}
              </p>
            )}

            {mpOnly && (
              <span className="inline-flex items-center gap-1 mb-1.5 bg-error-container text-on-error-container text-label-sm font-bold px-2 py-0.5 rounded-full">
                Solo Mercado Pago
              </span>
            )}

            <div className="flex items-center gap-3 text-label-md text-on-surface-variant">
              {/* Por encargo, el tiempo de preparación miente: "30 min" se lee
                  como "llega en 30 minutos", y llega a la noche. En su lugar
                  va desde qué hora entrega, que es lo que decide si pido. */}
              {soloEncargo ? (
                <span className="flex items-center gap-1 text-on-surface font-semibold">
                  <Clock className="size-3.5 shrink-0" />
                  Por encargo
                  {entregaDesde ? ` · entrega desde ${entregaDesde}` : ""}
                </span>
              ) : prepTimeMin ? (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5 shrink-0" />
                  {prepTimeMin} min
                </span>
              ) : null}
              {minOrderAmount && minOrderAmount > 0 ? (
                <span className="flex items-center gap-1">
                  <Bike className="size-3.5 shrink-0" />
                  Mín. {formatARS(minOrderAmount)}
                </span>
              ) : null}
              {!soloEncargo && !prepTimeMin && !minOrderAmount && (
                <span className="flex items-center gap-1">
                  <Clock className="size-3.5 shrink-0" />
                  ~30 min
                </span>
              )}
              {isOpen && horario?.tipo === "cierra" && (
                <span className="text-success font-semibold">
                  {/* Para el que trabaja por encargo, la hora de cierre es
                      hasta cuándo toma pedidos, no hasta cuándo entrega. */}
                  {soloEncargo ? "Pedidos hasta las " : "Hasta las "}
                  {horario.hora}
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>

      {/* Favorito */}
      {businessId ? (
        <div className="absolute top-3 right-3 z-10">
          <FavoriteButton
            businessId={businessId}
            initial={Boolean(isFavorite)}
            variant="icon"
          />
        </div>
      ) : null}
    </div>
  );
}
