"use client";

import { useActionState } from "react";
import { registerRiderAction } from "../actions";
import { Loader2, Bike } from "@/components/icons";

export function OnboardingForm() {
  const [state, action, pending] = useActionState(registerRiderAction, null);

  return (
    <div className="px-4 py-8 max-w-md mx-auto">
      <div className="text-center mb-6">
        <div className="size-16 mx-auto rounded-full bg-primary text-on-primary flex items-center justify-center mb-3">
          <Bike className="size-8" />
        </div>
        <h1 className="text-headline-lg font-bold">Sumate como rider</h1>
        <p className="text-body-sm text-on-surface-variant mt-1">
          Completá estos datos para empezar a hacer entregas en Oberá.
        </p>
      </div>
      <form action={action} className="space-y-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">DNI</span>
          <input
            type="text"
            name="dni"
            required
            inputMode="numeric"
            placeholder="40123456"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Vehículo</span>
          <select
            name="vehicle_type"
            defaultValue="moto"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          >
            <option value="moto">Moto</option>
            <option value="auto">Auto</option>
            <option value="bicicleta">Bicicleta</option>
            <option value="a_pie">A pie</option>
          </select>
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Patente (si corresponde)
          </span>
          <input
            type="text"
            name="vehicle_plate"
            placeholder="AB123CD"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
        {state?.error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {state.error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={pending}
          className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Activar mi cuenta
        </button>
      </form>
    </div>
  );
}
