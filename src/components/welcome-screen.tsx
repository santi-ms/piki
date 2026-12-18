"use client";

import { useSyncExternalStore } from "react";
import { MapPin, Bike, ShoppingBag, X } from "@/components/icons";

const STORAGE_KEY = "piki-welcomed-v1";

/**
 * Pantalla de bienvenida one-time para clientes nuevos.
 * Se muestra una sola vez después del primer login y no vuelve a aparecer.
 * Guardado en localStorage (sin request al servidor).
 */
// Estado guardado en localStorage. Si no se puede escribir (modo privado
// restrictivo), el cierre se recuerda en memoria mientras la página siga abierta.
const oyentes = new Set<() => void>();
let cerradaEnMemoria = false;

function subscribe(cb: () => void) {
  oyentes.add(cb);
  return () => {
    oyentes.delete(cb);
  };
}

function debeMostrarse(): boolean {
  if (cerradaEnMemoria) return false;
  try {
    return !localStorage.getItem(STORAGE_KEY);
  } catch {
    // localStorage no disponible (modo privado restrictivo)
    return false;
  }
}

const enElServidor = () => false;

export function WelcomeScreen({ userName }: { userName?: string | null }) {
  const visible = useSyncExternalStore(subscribe, debeMostrarse, enElServidor);

  const dismiss = () => {
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {}
    cerradaEnMemoria = true;
    oyentes.forEach((cb) => cb());
  };

  if (!visible) return null;

  const firstName = userName?.split(" ")[0];

  const steps = [
    {
      icon: <ShoppingBag className="size-6 text-primary" />,
      title: "Elegís un comercio",
      desc: "Restaurantes, heladerías, farmacias y más de tu ciudad.",
    },
    {
      icon: <MapPin className="size-6 text-primary" />,
      title: "Agregás productos",
      desc: "Armás tu pedido y confirmás tu dirección de entrega.",
    },
    {
      icon: <Bike className="size-6 text-primary" />,
      title: "Te lo llevamos",
      desc: "Un rider local retira y entrega en tu puerta.",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-surface-container-lowest rounded-3xl shadow-floating w-full max-w-sm animate-fade-up">
        {/* Header */}
        <div className="relative bg-primary rounded-t-3xl px-6 pt-8 pb-6 text-on-primary">
          <button
            type="button"
            onClick={dismiss}
            aria-label="Cerrar"
            className="absolute top-4 right-4 size-8 rounded-full bg-on-primary/10 flex items-center justify-center hover:bg-on-primary/20 transition-colors"
          >
            <X className="size-4" />
          </button>
          <p className="text-label-md font-semibold opacity-80 mb-1">
            Bienvenido a Piki
          </p>
          <h2 className="text-headline-lg font-black leading-tight">
            {firstName ? `¡Hola, ${firstName}!` : "¡Hola!"}
          </h2>
          <p className="text-body-sm opacity-80 mt-1">
            Delivery local en tu ciudad, hecho por vecinos para vecinos.
          </p>
        </div>

        {/* Steps */}
        <div className="px-6 py-5 space-y-4">
          {steps.map((s, i) => (
            <div key={i} className="flex items-start gap-4">
              <div className="shrink-0 size-10 rounded-full bg-primary-container/30 flex items-center justify-center">
                {s.icon}
              </div>
              <div className="pt-0.5">
                <p className="text-body-md font-semibold text-on-surface">{s.title}</p>
                <p className="text-body-sm text-on-surface-variant">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* CTA */}
        <div className="px-6 pb-6">
          <button
            type="button"
            onClick={dismiss}
            className="w-full bg-primary text-on-primary font-bold py-3.5 rounded-full text-body-md"
          >
            ¡Empezar a pedir!
          </button>
        </div>
      </div>
    </div>
  );
}
