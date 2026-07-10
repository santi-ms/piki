"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { clearCityAction } from "@/lib/city-actions";

// Muestra "Piki <Ciudad>" y al tocar borra la cookie de ciudad,
// lo que hace reaparecer el modal de selección en /inicio.
export function CityBadge({ cityName }: { cityName?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  if (!cityName) {
    return (
      <span className="text-on-primary/75 text-label-md font-medium">
        Piki Delivery
      </span>
    );
  }

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await clearCityAction();
          router.push("/inicio");
          router.refresh();
        })
      }
      className="text-on-primary/75 text-label-md font-medium hover:text-on-primary transition-colors disabled:opacity-60"
    >
      Piki {cityName} <span className="underline underline-offset-2">· cambiar</span>
    </button>
  );
}
