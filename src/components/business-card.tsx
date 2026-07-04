import Link from "next/link";
import Image from "next/image";
import { Star, Clock } from "@/components/icons";
import { formatARS } from "@/lib/utils";
import { FavoriteButton } from "@/app/(app)/favoritos/favorite-button";

type BusinessCardProps = {
  slug: string;
  name: string;
  coverUrl?: string | null;
  category?: string | null;
  ratingAvg?: number | null;
  ratingCount?: number | null;
  prepTimeMin?: number | null;
  minOrderAmount?: number | null;
  isOpen?: boolean;
  businessId?: string;
  isFavorite?: boolean;
};

export function BusinessCard(props: BusinessCardProps) {
  const {
    slug,
    name,
    coverUrl,
    category,
    ratingAvg,
    ratingCount,
    prepTimeMin,
    minOrderAmount,
    isOpen = true,
    businessId,
    isFavorite,
  } = props;

  return (
    <div className="piki-business-card group relative bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden">
      <Link href={`/comercio/${slug}`} className="block">
        {/* Image area */}
        <div className="relative aspect-[16/10] bg-surface-container-high overflow-hidden">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={name}
              fill
              sizes="(min-width:1280px) 25vw, (min-width:768px) 33vw, 100vw"
              className="piki-business-card-img object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-surface-container-high to-surface-container-highest" />
          )}

          {/* Closed overlay */}
          {!isOpen && (
            <div className="absolute inset-0 bg-black/55 flex items-center justify-center">
              <span className="bg-black/70 text-white text-body-sm font-bold px-4 py-1.5 rounded-full backdrop-blur-sm">
                Cerrado
              </span>
            </div>
          )}

          {/* Category pill — top left */}
          {category && (
            <span className="absolute top-2.5 left-2.5 bg-black/55 text-white text-label-md px-2.5 py-1 rounded-full font-semibold backdrop-blur-sm">
              {category}
            </span>
          )}

          {/* Delivery time pill — bottom left */}
          {prepTimeMin && isOpen && (
            <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 bg-surface-container-lowest/95 text-on-surface text-label-md px-2.5 py-1 rounded-full font-semibold backdrop-blur-sm shadow-card">
              <Clock className="size-3" />
              {prepTimeMin} min
            </span>
          )}
        </div>

        {/* Info row */}
        <div className="px-3.5 py-3">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <h3 className="text-body-md font-bold text-on-surface line-clamp-1 flex-1">
              {name}
            </h3>
            {ratingAvg ? (
              <span className="flex items-center gap-1 shrink-0 text-label-md font-bold text-on-surface">
                <Star className="size-3.5 fill-primary text-primary" />
                {Number(ratingAvg).toFixed(1)}
                {ratingCount ? (
                  <span className="text-on-surface-variant font-normal">
                    ({ratingCount})
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>
          {minOrderAmount && minOrderAmount > 0 ? (
            <p className="text-label-md text-on-surface-variant">
              Mín. {formatARS(minOrderAmount)}
            </p>
          ) : (
            <p className="text-label-md text-on-surface-variant">Sin mínimo</p>
          )}
        </div>
      </Link>

      {/* Favorite button */}
      {businessId ? (
        <div className="absolute top-2.5 right-2.5 z-10">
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
