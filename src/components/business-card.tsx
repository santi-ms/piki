import Link from "next/link";
import Image from "next/image";
import { Star, Clock, Bike } from "@/components/icons";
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
  /** Si se pasa, muestra el corazón de favorito superpuesto. */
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
  const showFav = Boolean(businessId);
  return (
    <div className="piki-business-card group relative bg-surface-container-lowest rounded-2xl shadow-card overflow-hidden">
      <Link href={`/comercio/${slug}`} className="block">
        <div className="relative aspect-[16/9] bg-surface-container-high overflow-hidden">
          {coverUrl ? (
            <Image
              src={coverUrl}
              alt={name}
              fill
              sizes="(min-width:768px) 33vw, 100vw"
              className="piki-business-card-img object-cover"
            />
          ) : null}
          {!isOpen && (
            <div className="absolute inset-0 bg-on-surface/60 flex items-center justify-center">
              <span className="text-on-primary text-body-md font-bold">
                Cerrado
              </span>
            </div>
          )}
          {category && (
            <span className="absolute top-3 left-3 bg-surface-container-lowest/95 text-on-surface text-label-md px-2.5 py-1 rounded-full font-semibold">
              {category}
            </span>
          )}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-3 mb-1">
            <h3 className="text-body-lg font-semibold text-on-surface line-clamp-1">
              {name}
            </h3>
            {ratingAvg ? (
              <span className="flex items-center gap-1 shrink-0 bg-surface-container px-2 py-0.5 rounded-md text-label-md text-on-surface font-bold">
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
          <div className="flex items-center gap-3 text-body-sm text-on-surface-variant">
            {prepTimeMin ? (
              <span className="flex items-center gap-1">
                <Clock className="size-3.5" />
                {prepTimeMin} min
              </span>
            ) : null}
            {minOrderAmount && minOrderAmount > 0 ? (
              <span className="flex items-center gap-1">
                <Bike className="size-3.5" />
                Mín. {formatARS(minOrderAmount)}
              </span>
            ) : null}
          </div>
        </div>
      </Link>
      {showFav ? (
        <div className="absolute top-3 right-3 z-10">
          <FavoriteButton
            businessId={businessId as string}
            initial={Boolean(isFavorite)}
            variant="icon"
          />
        </div>
      ) : null}
    </div>
  );
}
