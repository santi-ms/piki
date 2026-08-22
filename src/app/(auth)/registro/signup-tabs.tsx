"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useActionState } from "react";
import { signupAction } from "../actions";
import { ShoppingBag, Store, Bike, Mail } from "@/components/icons";
import { cn } from "@/lib/utils";
import { GoogleAuthButton } from "../_components/google-auth-button";
import { AppleAuthButton } from "../_components/apple-auth-button";
import { ReenviarConfirmacion } from "../_components/reenviar-confirmacion";
import { trackPixelEvent } from "@/components/meta-pixel";
import { Button } from "@/components/ui/button";

type Tipo = "cliente" | "comercio" | "repartidor";

const TABS: {
  key: Tipo;
  label: string;
  Icon: typeof ShoppingBag;
  role: "customer" | "business" | "rider";
  title: string;
  subtitle: string;
  cta: string;
  needsPhone: boolean;
  pendingNote?: string;
}[] = [
  {
    key: "cliente",
    label: "Cliente",
    Icon: ShoppingBag,
    role: "customer",
    title: "Crear cuenta",
    subtitle: "Sumate a Piki y empezá a pedir en tu ciudad.",
    cta: "Crear cuenta",
    needsPhone: false,
  },
  {
    key: "comercio",
    label: "Comercio",
    Icon: Store,
    role: "business",
    title: "Sumá tu comercio",
    subtitle:
      "Te creamos la cuenta y después completás los datos del local.",
    cta: "Crear cuenta de comercio",
    needsPhone: true,
    pendingNote:
      "Vamos a revisar tu solicitud antes de activar el comercio.",
  },
  {
    key: "repartidor",
    label: "Repartidor",
    Icon: Bike,
    role: "rider",
    title: "Sumate como repartidor",
    subtitle:
      "Te creamos la cuenta y después completás DNI y vehículo.",
    cta: "Crear cuenta de repartidor",
    needsPhone: true,
    pendingNote:
      "Vamos a revisar tu solicitud antes de habilitarte para entregar.",
  },
];

export function SignupTabs({ initial }: { initial: Tipo }) {
  const [tipo, setTipo] = useState<Tipo>(initial);
  const tab = TABS.find((t) => t.key === tipo)!;
  const [state, action, pending] = useActionState(signupAction, null);

  // Dispara el evento Lead a Meta Pixel cuando el signup llega a "sent".
  // Lead = registro intencional sin completar (el email todavia no esta
  // verificado). CompleteRegistration se dispararia en /auth/callback
  // pero como ese es server-side, lo dejamos solo Lead por ahora.
  useEffect(() => {
    if (state && "sent" in state && state.sent) {
      trackPixelEvent("Lead", { content_name: `signup_${tipo}` });
    }
  }, [state, tipo]);

  if (state && "sent" in state && state.sent) {
    return (
      <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary-container">
          <Mail className="size-6 text-on-primary-container" />
        </div>
        <h1 className="text-headline-lg font-bold mb-1">Revisá tu email</h1>
        <p className="text-body-sm text-on-surface-variant mb-4">
          Te mandamos un link de confirmación a{" "}
          <span className="font-semibold text-on-surface">{state.email}</span>.
          Hacé clic ahí para activar tu cuenta.
        </p>
        {/* Antes acá decía "¿No te llegó? Revisá spam o iniciar sesión", y ese
            link era el callejón: al intentar entrar sin confirmar, el login
            respondía "Email o contraseña incorrectos". Ahora se puede pedir el
            mail de nuevo desde acá mismo. */}
        <p className="text-body-sm text-on-surface-variant">
          ¿No te llegó? Fijate en spam, o pedilo de nuevo.
        </p>
        <ReenviarConfirmacion email={state.email} />
        <p className="text-body-sm text-on-surface-variant mt-4">
          ¿Ya lo confirmaste?{" "}
          <Link href="/iniciar-sesion" className="text-primary font-semibold">
            Iniciar sesión
          </Link>
          .
        </p>
      </div>
    );
  }

  return (
    <div className="bg-surface-container-lowest rounded-2xl p-6 shadow-card">
      <div
        role="tablist"
        aria-label="Tipo de cuenta"
        className="grid grid-cols-3 gap-1 mb-6 p-1 bg-surface-container-low rounded-full"
      >
        {TABS.map(({ key, label, Icon }) => {
          const active = key === tipo;
          return (
            <button
              key={key}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setTipo(key)}
              className={cn(
                "flex items-center justify-center gap-1.5 py-2 rounded-full text-label-md font-bold transition",
                active
                  ? "bg-primary text-on-primary shadow-card"
                  : "text-on-surface-variant hover:text-on-surface",
              )}
            >
              <Icon className="size-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      <h1 className="text-headline-lg font-bold mb-1">{tab.title}</h1>
      <p className="text-body-sm text-on-surface-variant mb-5">
        {tab.subtitle}
      </p>

      {tipo === "cliente" && (
        <>
          <AppleAuthButton />
          <GoogleAuthButton />
        </>
      )}

      <form action={action} className="space-y-4">
        {/* role discriminator */}
        <input type="hidden" name="role" value={tab.role} />

        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            {tipo === "comercio" ? "Nombre del responsable" : "Nombre y apellido"}
          </span>
          <input
            type="text"
            name="fullName"
            required
            autoComplete="name"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>

        <label className="block">
          <span className="text-label-md text-on-surface-variant">Email</span>
          <input
            type="email"
            name="email"
            required
            autoComplete="email"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>

        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            {tipo === "comercio" ? "Teléfono del comercio" : "Teléfono"}
            {tab.needsPhone ? "" : " (opcional)"}
          </span>
          <input
            type="tel"
            name="phone"
            required={tab.needsPhone}
            inputMode="tel"
            autoComplete="tel"
            placeholder="+54 9 3755 ..."
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
          {!tab.needsPhone ? (
            <span className="text-label-md text-on-surface-variant mt-1 inline-block">
              Nos sirve para coordinar con el rider si hace falta.
            </span>
          ) : null}
        </label>

        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Contraseña
          </span>
          <input
            type="password"
            name="password"
            required
            minLength={8}
            autoComplete="new-password"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
          <span className="text-label-md text-on-surface-variant mt-1 inline-block">
            Mínimo 8 caracteres.
          </span>
        </label>

        {tab.pendingNote && (
          <p className="text-body-sm text-on-surface-variant bg-primary-container/15 border border-primary-container/40 rounded-lg px-3 py-2">
            {tab.pendingNote}
          </p>
        )}

        {state?.error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {state.error}
          </p>
        ) : null}

        <Button type="submit" size="lg" block loading={pending}>
          {tab.cta}
        </Button>
      </form>

      <p className="text-body-sm text-center mt-6 text-on-surface-variant">
        ¿Ya tenés cuenta?{" "}
        <Link href="/iniciar-sesion" className="text-primary font-semibold">
          Iniciar sesión
        </Link>
      </p>
    </div>
  );
}
