"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { registerRiderAction } from "../actions";
import { Loader2 } from "@/components/icons";
import { bricolage } from "@/app/_noche/fuente";
import "@/app/_noche/dia.css";
import { ImageUploader } from "@/components/image-uploader";

type VehicleType = "moto" | "auto" | "bicicleta" | "a_pie";
type City = { slug: string; name: string };
type Fleet = { slug: string; name: string };

export function OnboardingForm({
  userId,
  cities,
  fleets = [],
}: {
  userId: string;
  cities: City[];
  fleets?: Fleet[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [dni, setDni] = useState("");
  const [vehicleType, setVehicleType] = useState<VehicleType>("moto");
  const [citySlug, setCitySlug] = useState(cities[0]?.slug ?? "obera");
  // "" = independiente. La lista sale de la tabla fleets, así que agregar una
  // empresa nueva no toca este formulario.
  const [fleetSlug, setFleetSlug] = useState("");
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
        city_slug: citySlug,
        fleet_slug: fleetSlug || undefined,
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
    <div className={`${bricolage.variable} dia px-4 py-8 md:py-12 max-w-md mx-auto`}>
      <h1 className="d dia-titulo">Sumate como rider</h1>
      <p className="dia-bajada mb-8">
        5 minutos. Revisamos la documentación en 24-48hs y te avisamos por
        email apenas estés habilitado.
      </p>

      {/* Cómo ganás plata — lo más importante antes del formulario. Dice lo
          mismo que /rider/ayuda: este bloque quedó una vez con el modelo viejo
          (el envío "siempre se cobra en la puerta") y un rider que le creyera
          cobraba el envío dos veces en los pedidos de Mercado Pago. */}
      <section className="dia-bloque">
        <h2 className="d dia-subtitulo">¿Cómo ganás plata?</h2>
        <p>
          <strong>Cobrás el costo de envío de cada entrega, y nada más.</strong>{" "}
          La comisión y el cargo de servicio son cosa del comercio con Piki —
          vos no los manejás. Cómo te llega el envío depende de cómo pagó el
          cliente:
        </p>
        <ol className="dia-numerada">
          <li>
            <span className="dia-num">1</span>
            <span>
              <strong>Pedido en efectivo:</strong>{" "}
              le cobrás el total al cliente al entregar, te quedás con tu envío
              en el acto y le dejás el resto al comercio.
            </span>
          </li>
          <li>
            <span className="dia-num">2</span>
            <span>
              <strong>Pedido por Mercado Pago:</strong>{" "}
              el cliente ya pagó todo online, envío incluido —{" "}
              <strong>no le cobrás nada en la puerta</strong>.
              Piki te transfiere el envío dentro de las 24-48hs de la entrega.
            </span>
          </li>
          <li>
            <span className="dia-num">3</span>
            <span>
              Cada pedido te dice{" "}
              <strong>antes de tomarlo</strong> si
              es en efectivo o por Mercado Pago, y cuánto pagará de envío.
            </span>
          </li>
        </ol>
        <div className="dia-nota">
          <p className="font-semibold">El costo de envío lo calcula Piki según la distancia.</p>
          <p className="mt-0.5">
            Cuanto más lejos entregás, más cobrás. El envío es tuyo completo:
            los cupones de descuento del cliente no lo tocan.
          </p>
        </div>
      </section>

      <section className="dia-bloque">
        <h2 className="d dia-subtitulo">Qué vamos a pedirte</h2>
        <ul className="dia-checklist">
          <li>
            <span className="dia-casilla" aria-hidden="true" />
            <span>
              <strong>DNI</strong> (frente y dorso) para verificar tu identidad.
            </span>
          </li>
          <li>
            <span className="dia-casilla" aria-hidden="true" />
            <span>
              <strong>Licencia de conducir</strong> si vas a usar moto o auto.
            </span>
          </li>
          <li>
            <span className="dia-casilla" aria-hidden="true" />
            <span>Tipo y patente del vehículo (si corresponde).</span>
          </li>
          <li>
            <span className="dia-casilla" aria-hidden="true" />
            <span>Foto del vehículo (opcional, ayuda al cliente a reconocerte).</span>
          </li>
        </ul>
        <p className="dia-letra-chica">
          Las fotos son privadas — solo el equipo de Piki las ve para validar.
        </p>
      </section>

      <div className="space-y-5 dia-panel">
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
            Ciudad *
          </span>
          <select
            value={citySlug}
            onChange={(e) => setCitySlug(e.target.value)}
            className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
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

        {fleets.length > 0 && (
          <label className="block">
            <span className="text-label-md text-on-surface-variant">
              ¿Trabajás con una empresa de mandados?
            </span>
            <select
              value={fleetSlug}
              onChange={(e) => setFleetSlug(e.target.value)}
              className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-4 py-3 text-body-md"
            >
              <option value="">No, reparto por mi cuenta</option>
              {fleets.map((f) => (
                <option key={f.slug} value={f.slug}>{f.name}</option>
              ))}
            </select>
            {fleetSlug && (
              <span className="text-label-md text-on-surface-variant mt-1 inline-block">
                La empresa va a ver tus entregas de Piki en su panel.
              </span>
            )}
          </label>
        )}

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

        <div className="border-t border-outline-variant/40 pt-5">
          <h2 className="d text-[1.4rem] mb-1">Documentación</h2>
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
              className="dia-link"
            >
              Términos y Condiciones
            </a>{" "}
            y la{" "}
            <a
              href="/legales/privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className="dia-link"
            >
              Política de Privacidad
            </a>
            . Entiendo que trabajo como <strong>repartidor independiente</strong>,
            sin relación de dependencia con Piki, y que mi ingreso es el{" "}
            <strong>costo de envío de cada entrega</strong>: en los pedidos en
            efectivo lo cobro del total que me paga el cliente (y entrego el
            resto al comercio), y en los pedidos pagados por Mercado Pago no
            cobro nada en la puerta — Piki me lo transfiere después de la
            entrega.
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
          className="dia-btn w-full flex items-center justify-center gap-2"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          Enviar para revisión
        </button>
      </div>

      <p className="dia-letra-chica mt-6">
        <strong>¿Qué pasa después?</strong>{" "}
        Revisamos tu documentación en 24-48hs hábiles. Te avisamos por email
        apenas estés habilitado y desde la app podés ponerte online cuando
        quieras empezar.
      </p>
    </div>
  );
}
