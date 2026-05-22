"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { registerRiderAction } from "../actions";
import { Loader2, Bike } from "@/components/icons";
import { ImageUploader } from "@/components/image-uploader";

type VehicleType = "moto" | "auto" | "bicicleta" | "a_pie";

export function OnboardingForm({ userId }: { userId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [dni, setDni] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("moto");
  const [plate, setPlate] = useState("");
  const [dniFront, setDniFront] = useState<string | null>(null);
  const [dniBack, setDniBack] = useState<string | null>(null);
  const [license, setLicense] = useState<string | null>(null);
  const [vehiclePhoto, setVehiclePhoto] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const needsLicense = vehicleType === "moto" || vehicleType === "auto";

  const submit = () => {
    setError(null);
    if (dni.trim().length < 6) {
      setError("Ingresá un DNI válido.");
      return;
    }
    if (!dniFront || !dniBack) {
      setError("Subí foto frente y dorso del DNI.");
      return;
    }
    if (needsLicense && !license) {
      setError("Para moto/auto necesitamos foto de la licencia.");
      return;
    }
    if (!acceptedTerms) {
      setError("Tenés que aceptar los términos y condiciones para continuar.");
      return;
    }
    startTransition(async () => {
      const r = await registerRiderAction({
        dni: dni.trim(),
        vehicle_type: vehicleType,
        vehicle_plate: plate.trim() || undefined,
        dni_front_url: dniFront,
        dni_back_url: dniBack,
        license_url: license ?? undefined,
        vehicle_photo_url: vehiclePhoto ?? undefined,
      });
      if (r && "error" in r) {
        const msg = r.error ?? "No pudimos enviar tu solicitud.";
        setError(msg);
        toast.error(msg);
        return;
      }
      toast.success("Solicitud enviada. Te avisamos por email cuando te aprobemos.");
      router.push("/rider");
    });
  };

  return (
    <div className="px-4 py-8 max-w-md mx-auto">
      <div className="text-center mb-5">
        <div className="size-16 mx-auto rounded-full bg-primary text-on-primary flex items-center justify-center mb-3">
          <Bike className="size-8" />
        </div>
        <h1 className="text-headline-lg font-bold">Sumate como rider</h1>
        <p className="text-body-sm text-on-surface-variant mt-1">
          5 minutos. Revisamos la documentación en 24-48hs y te avisamos por
          email apenas estés habilitado.
        </p>
      </div>

      <div className="bg-primary-container/20 border border-primary/30 rounded-2xl p-4 mb-5 space-y-2">
        <p className="text-body-sm font-bold">Qué vamos a pedirte</p>
        <ul className="text-body-sm text-on-surface-variant space-y-1 list-disc pl-5">
          <li>
            <strong>DNI</strong> (frente y dorso) para verificar tu identidad.
          </li>
          <li>
            <strong>Licencia de conducir</strong> si vas a usar moto o auto.
          </li>
          <li>Tipo y patente del vehículo (si corresponde).</li>
          <li>Foto del vehículo (opcional, ayuda al cliente a reconocerte).</li>
        </ul>
        <p className="text-label-md text-on-surface-variant pt-1">
          Las fotos son privadas — solo el equipo de Piki las ve para validar.
        </p>
      </div>

      <div className="space-y-5 bg-surface-container-lowest rounded-2xl p-5 shadow-card">
        <label className="block">
          <span className="text-label-md text-on-surface-variant">DNI *</span>
          <input
            type="text"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            inputMode="numeric"
            placeholder="40123456"
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          />
        </label>

        <label className="block">
          <span className="text-label-md text-on-surface-variant">
            Vehículo *
          </span>
          <select
            value={vehicleType}
            onChange={(e) => setVehicleType(e.target.value as VehicleType)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          >
            <option value="moto">Moto</option>
            <option value="auto">Auto</option>
            <option value="bicicleta">Bicicleta</option>
            <option value="a_pie">A pie</option>
          </select>
        </label>

        {(vehicleType === "moto" || vehicleType === "auto") && (
          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              Patente
            </span>
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value.toUpperCase())}
              placeholder="AB123CD"
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md uppercase"
            />
          </label>
        )}

        <div className="border-t border-outline-variant/40 pt-4">
          <h2 className="text-headline-md font-semibold mb-1">Documentación</h2>
          <p className="text-label-md text-on-surface-variant mb-4">
            Las fotos son privadas — solo el equipo de Piki las ve para validar
            tu identidad.
          </p>

          <div className="grid grid-cols-2 gap-3">
            <ImageUploader
              bucket="documents"
              folder={`${userId}/dni`}
              value={dniFront}
              onChange={setDniFront}
              label="DNI (frente) *"
              aspect="wide"
            />
            <ImageUploader
              bucket="documents"
              folder={`${userId}/dni`}
              value={dniBack}
              onChange={setDniBack}
              label="DNI (dorso) *"
              aspect="wide"
            />
          </div>

          {needsLicense && (
            <div className="mt-3">
              <ImageUploader
                bucket="documents"
                folder={`${userId}/license`}
                value={license}
                onChange={setLicense}
                label="Licencia de conducir *"
                aspect="wide"
              />
            </div>
          )}

          <div className="mt-3">
            <ImageUploader
              bucket="documents"
              folder={`${userId}/vehicle`}
              value={vehiclePhoto}
              onChange={setVehiclePhoto}
              label="Foto del vehículo (opcional)"
              aspect="wide"
            />
          </div>
        </div>

        <label className="flex items-start gap-2 text-body-sm">
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(e) => setAcceptedTerms(e.target.checked)}
            className="mt-1 accent-primary"
          />
          <span>
            Acepto los{" "}
            <a
              href="/legales/terminos"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-semibold underline"
            >
              Términos y Condiciones
            </a>{" "}
            y la{" "}
            <a
              href="/legales/privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-semibold underline"
            >
              Política de Privacidad
            </a>
            . Entiendo que trabajo como <strong>repartidor independiente</strong>,
            sin relación de dependencia con Piki, y que cobro el costo de envío
            en efectivo directamente del cliente en cada entrega.
          </span>
        </label>

        {error && (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={pending || !acceptedTerms}
          className="w-full bg-primary text-on-primary font-bold py-3 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Enviar para revisión
        </button>
      </div>

      <div className="text-label-md text-on-surface-variant mt-5">
        <p>
          <strong className="text-on-surface">¿Qué pasa después?</strong>{" "}
          Revisamos tu documentación en 24-48hs hábiles. Te avisamos por email
          apenas estés habilitado y desde la app podés ponerte online cuando
          quieras empezar.
        </p>
      </div>
    </div>
  );
}
