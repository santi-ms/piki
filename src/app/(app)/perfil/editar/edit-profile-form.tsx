"use client";

import { useActionState, useEffect } from "react";
import { toast } from "sonner";
import { changePasswordAction, updateProfileAction } from "./actions";
import { Loader2 } from "@/components/icons";

export function EditProfileForm({
  defaultName,
  defaultPhone,
  email,
}: {
  defaultName: string;
  defaultPhone: string;
  email: string;
}) {
  const [pState, pAction, pPending] = useActionState(updateProfileAction, null);
  const [wState, wAction, wPending] = useActionState(changePasswordAction, null);

  useEffect(() => {
    if (!pState) return;
    if ("error" in pState && pState.error) toast.error(pState.error);
    else if ("ok" in pState && pState.ok) toast.success("Datos actualizados");
  }, [pState]);

  useEffect(() => {
    if (!wState) return;
    if ("error" in wState && wState.error) toast.error(wState.error);
    else if ("ok" in wState && wState.ok) toast.success("Contraseña actualizada");
  }, [wState]);

  return (
    <div className="space-y-4">
      {/* Datos personales */}
      <form
        action={pAction}
        className="space-y-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card animate-slide-up"
        style={{ animationDelay: "60ms" }}
      >
        <h2 className="text-body-md font-bold text-on-surface">Datos personales</h2>

        <label className="block">
          <span className="text-label-md text-on-surface-variant">Nombre y apellido</span>
          <input
            type="text"
            name="fullName"
            required
            defaultValue={defaultName}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Teléfono</span>
          <input
            type="tel"
            name="phone"
            defaultValue={defaultPhone}
            placeholder="+54 9 3755 ..."
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>
        <div>
          <span className="text-label-md text-on-surface-variant">Email</span>
          <p className="mt-1 text-body-md text-on-surface-variant">
            {email}{" "}
            <span className="text-label-md">(no se puede cambiar)</span>
          </p>
        </div>

        {pState && "error" in pState && pState.error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {pState.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pPending}
          className="w-full bg-primary text-on-primary font-bold py-3.5 rounded-2xl flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {pPending && <Loader2 className="size-4 animate-spin" />}
          Guardar cambios
        </button>
      </form>

      {/* Contraseña */}
      <form
        action={wAction}
        className="space-y-4 bg-surface-container-lowest rounded-2xl p-5 shadow-card animate-slide-up"
        style={{ animationDelay: "120ms" }}
      >
        <h2 className="text-body-md font-bold text-on-surface">Contraseña</h2>
        <label className="block">
          <span className="text-label-md text-on-surface-variant">Nueva contraseña</span>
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
        {wState && "error" in wState && wState.error ? (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {wState.error}
          </p>
        ) : null}
        <button
          type="submit"
          disabled={wPending}
          className="w-full bg-surface-container-high text-on-surface font-semibold py-3.5 rounded-2xl flex items-center justify-center gap-2 disabled:opacity-70"
        >
          {wPending && <Loader2 className="size-4 animate-spin" />}
          Cambiar contraseña
        </button>
      </form>
    </div>
  );
}
