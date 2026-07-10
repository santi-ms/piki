"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCityAction } from "@/lib/city-actions";
import { Loader2 } from "@/components/icons";

type City = { slug: string; name: string; is_pre_launch: boolean };

export function CityPickerModal({ cities }: { cities: City[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();

  const pick = (slug: string) => {
    start(async () => {
      await setCityAction(slug);
      router.refresh();
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 px-4 pb-4 sm:pb-0">
      <div className="bg-surface-container-lowest rounded-3xl w-full max-w-sm shadow-xl p-6 animate-fade-up">
        <div className="mb-5 text-center">
          <span className="text-4xl block mb-3">📍</span>
          <h2 className="text-headline-md font-black text-on-surface">
            ¿En qué ciudad estás?
          </h2>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Elegí tu ciudad para ver los comercios disponibles.
          </p>
        </div>

        <ul className="space-y-3">
          {cities.map((city) => (
            <li key={city.slug}>
              <button
                type="button"
                onClick={() => pick(city.slug)}
                disabled={pending}
                className="w-full flex items-center justify-between gap-3 px-5 py-4 rounded-2xl border-2 border-outline-variant/40 hover:border-primary hover:bg-primary/5 transition-colors disabled:opacity-60 text-left"
              >
                <div>
                  <p className="text-body-md font-bold text-on-surface">{city.name}</p>
                  {city.is_pre_launch && (
                    <p className="text-label-md text-on-surface-variant">Próximamente</p>
                  )}
                </div>
                {pending ? (
                  <Loader2 className="size-5 text-primary animate-spin shrink-0" />
                ) : (
                  <span className="text-primary font-bold text-label-md shrink-0">Elegir →</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
