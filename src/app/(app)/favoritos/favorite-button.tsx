"use client";

import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { Heart } from "@/components/icons";
import { toggleFavoriteAction } from "./actions";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  businessId,
  initial,
  variant = "icon",
}: {
  businessId: string;
  initial: boolean;
  variant?: "icon" | "pill";
}) {
  const [isFav, setIsFav] = useOptimistic(initial);
  const [pending, start] = useTransition();

  const onClick = () => {
    const next = !isFav;
    start(async () => {
      setIsFav(next);
      const r = await toggleFavoriteAction(businessId);
      if ("error" in r) {
        setIsFav(initial);
        toast.error(r.error ?? "No pudimos guardar el favorito.");
      } else {
        toast.success(next ? "Agregado a favoritos" : "Quitado de favoritos");
      }
    });
  };

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className={cn(
          "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-label-md font-semibold border transition",
          isFav
            ? "bg-primary text-on-primary border-primary"
            : "bg-surface-container-lowest text-on-surface border-outline-variant/60 hover:bg-surface-container",
        )}
      >
        <Heart className={cn("size-4", isFav && "fill-on-primary")} />
        {isFav ? "Favorito" : "Agregar a favoritos"}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-label={isFav ? "Quitar de favoritos" : "Agregar a favoritos"}
      className={cn(
        "size-10 rounded-full bg-surface-container-lowest/95 backdrop-blur flex items-center justify-center shadow-card transition",
        isFav ? "text-primary" : "text-on-surface-variant hover:text-on-surface",
      )}
    >
      <Heart className={cn("size-5", isFav && "fill-primary")} />
    </button>
  );
}
