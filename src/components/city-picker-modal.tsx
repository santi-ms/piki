"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setCityAction, joinCityWaitlistAction } from "@/lib/city-actions";
import { Loader2, Check, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

type City = { slug: string; name: string; is_pre_launch: boolean };

export function CityPickerModal({ cities }: { cities: City[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  // Ciudad de la lista "próximamente" que se tocó: abre el formulario.
  const [esperando, setEsperando] = useState<City | null>(null);

  const disponibles = cities.filter((c) => !c.is_pre_launch);
  const proximas = cities.filter((c) => c.is_pre_launch);

  const pick = (slug: string) => {
    start(async () => {
      await setCityAction(slug);
      router.refresh();
    });
  };

  if (esperando) {
    return (
      // Sin onClose, igual que el resto del selector: la única forma de volver
      // a la lista es la X que trae el formulario. Con onClose, el fondo y
      // Escape también cerraban — y como volver a la lista descarta el estado
      // del formulario, rozar el fondo después de tipear nombre y WhatsApp
      // borraba todo. Eso no pasaba antes de que este modal usara la pieza
      // común: el envoltorio viejo no se cerraba de ninguna de las dos formas.
      <Modal open>
        <WaitlistForm city={esperando} onClose={() => setEsperando(null)} />
      </Modal>
    );
  }

  return (
    // Sin onClose: elegir ciudad es obligatorio para que la app tenga algo que
    // mostrar, así que este modal no se cierra ni con Escape ni por el fondo.
    <Modal open label="¿En qué ciudad estás?">
      <div className="mb-5 text-center">
        <span className="text-4xl block mb-3">📍</span>
        <h2 className="text-headline-md font-black text-on-surface">
          ¿En qué ciudad estás?
        </h2>
        <p className="text-body-sm text-on-surface-variant mt-1">
          Elegí tu ciudad para ver los comercios disponibles.
        </p>
      </div>

      {disponibles.length > 0 && (
        <>
          <p className="text-label-md font-bold text-primary uppercase tracking-wide mb-2">
            Ciudades disponibles
          </p>
          <ul className="space-y-3">
            {disponibles.map((city) => (
              <li key={city.slug}>
                <button
                  type="button"
                  onClick={() => pick(city.slug)}
                  disabled={pending}
                  className="w-full flex items-center justify-between gap-3 px-5 py-4 rounded-2xl border-2 border-outline-variant/40 hover:border-primary hover:bg-primary/5 transition-colors disabled:opacity-60 text-left"
                >
                  <p className="text-body-md font-bold text-on-surface">
                    {city.name}
                  </p>
                  {pending ? (
                    <Loader2 className="size-5 text-primary animate-spin shrink-0" />
                  ) : (
                    <span className="text-primary font-bold text-label-md shrink-0">
                      Elegir →
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {proximas.length > 0 && (
        <>
          {/* Apagadas y abajo: se ve de un vistazo cuáles andan y cuáles no.
              Antes iban todas juntas con el mismo botón, y el que elegía una que
              no había abierto entraba a una app vacía sin entender por qué. */}
          <p className="text-label-md font-bold text-on-surface-variant uppercase tracking-wide mt-6 mb-2">
            Próximos lanzamientos
          </p>
          <ul className="space-y-2">
            {proximas.map((city) => (
              <li key={city.slug}>
                <button
                  type="button"
                  onClick={() => setEsperando(city)}
                  className="w-full flex items-center justify-between gap-3 px-5 py-3.5 rounded-2xl border border-outline-variant/40 bg-surface-container/40 hover:bg-surface-container transition-colors text-left"
                >
                  <p className="text-body-md font-semibold text-on-surface-variant">
                    {city.name}
                  </p>
                  <span className="text-label-md text-on-surface-variant shrink-0">
                    Avisame →
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </Modal>
  );
}

function WaitlistForm({ city, onClose }: { city: City; onClose: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  if (listo) {
    return (
      <div className="text-center py-4">
        <div className="size-14 rounded-full bg-primary/15 text-primary flex items-center justify-center mx-auto mb-4">
          <Check className="size-7" />
        </div>
        <h2 className="text-headline-md font-black text-on-surface">
          ¡Listo! Te anotamos
        </h2>
        <p className="text-body-sm text-on-surface-variant mt-2">
          Te escribimos por WhatsApp apenas Piki abra en {city.name}.
        </p>
        <Button size="lg" block className="mt-6" onClick={onClose}>
          Volver
        </Button>
      </div>
    );
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    setError(null);
    start(async () => {
      const r = await joinCityWaitlistAction({
        citySlug: city.slug,
        fullName: String(datos.get("nombre") ?? ""),
        phone: String(datos.get("whatsapp") ?? ""),
        email: String(datos.get("email") ?? ""),
      });
      if ("error" in r) setError(r.error);
      else setListo(true);
    });
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3 mb-1">
        <span className="text-label-md font-bold text-primary uppercase tracking-wide bg-primary/10 px-2.5 py-1 rounded-full">
          Próximamente
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="text-on-surface-variant hover:text-on-surface -mt-1"
        >
          <X className="size-5" />
        </button>
      </div>

      <h2 className="text-headline-md font-black text-on-surface mt-3">
        Piki llega a {city.name}
      </h2>
      <p className="text-body-sm text-on-surface-variant mt-1 mb-5">
        Dejanos tus datos y te avisamos el día del lanzamiento.
      </p>

      <form onSubmit={submit} className="space-y-4">
        <Campo
          label="Nombre completo"
          name="nombre"
          placeholder="Ej: Juan Pérez"
          required
          autoComplete="name"
        />
        <Campo
          label="WhatsApp"
          name="whatsapp"
          placeholder="Ej: 3755 123456"
          required
          inputMode="tel"
          autoComplete="tel"
        />
        <Campo
          label="Email (opcional)"
          name="email"
          placeholder="tu@email.com"
          type="email"
          autoComplete="email"
        />

        {error && (
          <p className="text-body-sm text-error bg-error-container/25 rounded-xl px-3 py-2">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" block loading={pending}>
          Avisame cuando abran
        </Button>
      </form>
    </div>
  );
}

function Campo({
  label,
  name,
  ...props
}: {
  label: string;
  name: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="text-label-md font-semibold text-on-surface block mb-1.5">
        {label}
      </span>
      <input
        name={name}
        className="w-full px-4 py-3 rounded-xl border-2 border-outline-variant/40 bg-surface-container-lowest text-body-md text-on-surface placeholder:text-on-surface-variant/60 focus:border-primary focus:outline-none"
        {...props}
      />
    </label>
  );
}
