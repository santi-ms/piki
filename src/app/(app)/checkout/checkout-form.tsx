"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-store";
import { formatARS } from "@/lib/utils";
import { checkoutAction } from "@/app/(app)/carrito/actions";
import { ArrowLeft, MapPin, Loader2 } from "@/components/icons";

type SavedAddress = {
  id: string;
  label: string;
  street: string;
  number: string | null;
  apartment: string | null;
  neighborhood: string | null;
  reference: string | null;
  is_default: boolean;
};

type Props = {
  addresses: SavedAddress[];
  defaultLat: number;
  defaultLng: number;
};

export function CheckoutForm({ addresses, defaultLat, defaultLng }: Props) {
  const router = useRouter();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const items = useCart((s) => s.items);
  const businessId = useCart((s) => s.businessId);
  const businessName = useCart((s) => s.businessName);
  const businessSlug = useCart((s) => s.businessSlug);
  const clear = useCart((s) => s.clear);

  const [addressMode, setAddressMode] = useState<"saved" | "new">(
    addresses.length ? "saved" : "new",
  );
  const [savedId, setSavedId] = useState<string>(
    addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? "",
  );
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "mercadopago">(
    "cash",
  );
  const [cashChangeFor, setCashChangeFor] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // New address form
  const [na, setNa] = useState({
    label: "Casa",
    street: "",
    number: "",
    apartment: "",
    neighborhood: "",
    reference: "",
    is_default: addresses.length === 0,
  });
  const [coords, setCoords] = useState({ lat: defaultLat, lng: defaultLng });
  const [locating, setLocating] = useState(false);

  const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);

  if (!hydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (items.length === 0 || !businessId) {
    return (
      <div className="px-4 py-12 text-center">
        <p className="text-body-md text-on-surface-variant mb-4">
          Tu carrito está vacío.
        </p>
        <Link
          href="/inicio"
          className="inline-block bg-primary text-on-primary px-5 py-3 rounded-full font-semibold"
        >
          Volver a comercios
        </Link>
      </div>
    );
  }

  const useMyLocation = () => {
    if (!("geolocation" in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  const submit = () => {
    setError(null);
    startTransition(async () => {
      const cashChange = cashChangeFor ? Number(cashChangeFor) : undefined;
      const result = await checkoutAction({
        businessId,
        items: items.map((i) => ({
          product_id: i.productId,
          quantity: i.quantity,
        })),
        paymentMethod,
        cashChangeFor: paymentMethod === "cash" ? cashChange : undefined,
        customerNotes: notes || undefined,
        addressId: addressMode === "saved" ? savedId : undefined,
        newAddress:
          addressMode === "new"
            ? {
                label: na.label || "Casa",
                street: na.street,
                number: na.number || undefined,
                apartment: na.apartment || undefined,
                neighborhood: na.neighborhood || undefined,
                reference: na.reference || undefined,
                lat: coords.lat,
                lng: coords.lng,
                is_default: na.is_default,
              }
            : undefined,
      });
      if (result && "error" in result) {
        setError(result.error);
        return;
      }
      // Redirect happened server-side; clear cart on the client.
      clear();
      router.refresh();
    });
  };

  const newAddressValid =
    addressMode === "new" ? na.street.trim().length > 0 : true;
  const canSubmit = !pending && newAddressValid;

  return (
    <div className="max-w-2xl mx-auto px-4 md:px-8 py-6">
      <div className="flex items-center gap-3 mb-6">
        <Link
          href="/carrito"
          className="size-10 rounded-full bg-surface-container-low flex items-center justify-center"
          aria-label="Volver"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="text-headline-lg font-bold">Finalizar pedido</h1>
          <p className="text-body-sm text-on-surface-variant">
            En{" "}
            <Link
              href={`/comercio/${businessSlug}`}
              className="text-primary font-semibold"
            >
              {businessName}
            </Link>
          </p>
        </div>
      </div>

      <Section title="Dirección de entrega">
        {addresses.length > 0 && (
          <div className="flex gap-2 mb-3 text-label-md">
            <PillButton
              active={addressMode === "saved"}
              onClick={() => setAddressMode("saved")}
            >
              Guardadas
            </PillButton>
            <PillButton
              active={addressMode === "new"}
              onClick={() => setAddressMode("new")}
            >
              Nueva
            </PillButton>
          </div>
        )}

        {addressMode === "saved" ? (
          <ul className="space-y-2">
            {addresses.map((a) => (
              <li key={a.id}>
                <label
                  className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
                    savedId === a.id
                      ? "border-primary bg-primary-container/10"
                      : "border-outline-variant/60"
                  }`}
                >
                  <input
                    type="radio"
                    name="address"
                    className="mt-1 accent-primary"
                    checked={savedId === a.id}
                    onChange={() => setSavedId(a.id)}
                  />
                  <div>
                    <p className="text-body-md font-semibold">
                      {a.label}{" "}
                      {a.is_default && (
                        <span className="text-label-md text-primary font-normal">
                          (predeterminada)
                        </span>
                      )}
                    </p>
                    <p className="text-body-sm text-on-surface-variant">
                      {a.street} {a.number ?? ""}
                      {a.apartment ? `, dto ${a.apartment}` : ""}
                      {a.neighborhood ? ` · ${a.neighborhood}` : ""}
                    </p>
                    {a.reference && (
                      <p className="text-label-md text-on-surface-variant mt-1">
                        {a.reference}
                      </p>
                    )}
                  </div>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Calle"
                required
                value={na.street}
                onChange={(v) => setNa({ ...na, street: v })}
              />
              <Input
                label="Número"
                value={na.number}
                onChange={(v) => setNa({ ...na, number: v })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Depto / piso"
                value={na.apartment}
                onChange={(v) => setNa({ ...na, apartment: v })}
              />
              <Input
                label="Barrio"
                value={na.neighborhood}
                onChange={(v) => setNa({ ...na, neighborhood: v })}
              />
            </div>
            <Input
              label="Referencia (color de portón, timbre…)"
              value={na.reference}
              onChange={(v) => setNa({ ...na, reference: v })}
            />
            <div className="flex items-center justify-between bg-surface-container-low rounded-xl px-3 py-2">
              <div className="flex items-center gap-2 text-body-sm">
                <MapPin className="size-4 text-primary" />
                <span>
                  Ubicación: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}
                </span>
              </div>
              <button
                type="button"
                onClick={useMyLocation}
                disabled={locating}
                className="text-label-md font-semibold text-primary disabled:opacity-50"
              >
                {locating ? "Localizando…" : "Usar mi ubicación"}
              </button>
            </div>
            <label className="flex items-center gap-2 text-body-sm">
              <input
                type="checkbox"
                checked={na.is_default}
                onChange={(e) =>
                  setNa({ ...na, is_default: e.target.checked })
                }
                className="accent-primary"
              />
              Guardar como predeterminada
            </label>
          </div>
        )}
      </Section>

      <Section title="Pago">
        <div className="space-y-2">
          <RadioRow
            checked={paymentMethod === "cash"}
            onChange={() => setPaymentMethod("cash")}
            title="Efectivo"
            subtitle="Pagás al rider cuando entrega."
          />
          <RadioRow
            checked={paymentMethod === "mercadopago"}
            onChange={() => setPaymentMethod("mercadopago")}
            title="Mercado Pago"
            subtitle="Próximamente — por ahora elegí efectivo."
            disabled
          />
        </div>
        {paymentMethod === "cash" && (
          <div className="mt-3">
            <Input
              label="¿Necesitás cambio? Indicá con qué pagás."
              type="number"
              value={cashChangeFor}
              onChange={(v) => setCashChangeFor(v)}
              placeholder="Ej: 20000"
            />
          </div>
        )}
      </Section>

      <Section title="Aclaraciones (opcional)">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Sin cebolla, dejar en portería, etc."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md resize-none"
        />
      </Section>

      <div className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
        <h3 className="text-headline-md font-semibold mb-3">Tu pedido</h3>
        <ul className="space-y-1 text-body-sm">
          {items.map((i) => (
            <li
              key={i.productId}
              className="flex justify-between text-on-surface-variant"
            >
              <span>
                {i.quantity}× {i.name}
              </span>
              <span className="text-on-surface font-medium">
                {formatARS(i.quantity * i.price)}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline-variant/40 mt-3 pt-3 flex justify-between text-body-md">
          <span className="text-on-surface-variant">Subtotal</span>
          <span className="font-semibold">{formatARS(subtotal)}</span>
        </div>
        <p className="text-label-md text-on-surface-variant mt-1">
          El envío se calcula al confirmar el pedido según la distancia.
        </p>
      </div>

      {error && (
        <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mb-4">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={!canSubmit}
        onClick={submit}
        className="w-full bg-primary text-on-primary font-bold py-4 rounded-full flex items-center justify-center gap-2 disabled:opacity-60"
      >
        {pending && <Loader2 className="size-4 animate-spin" />}
        Confirmar pedido
      </button>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4">
      <h2 className="text-headline-md font-semibold mb-3">{title}</h2>
      {children}
    </section>
  );
}

function PillButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-1.5 rounded-full font-semibold ${
        active
          ? "bg-primary text-on-primary"
          : "bg-surface-container text-on-surface-variant"
      }`}
    >
      {children}
    </button>
  );
}

function Input({
  label,
  value,
  onChange,
  required,
  type = "text",
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-label-md text-on-surface-variant">{label}</span>
      <input
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none rounded-xl px-3 py-2 text-body-md"
      />
    </label>
  );
}

function RadioRow({
  checked,
  onChange,
  title,
  subtitle,
  disabled,
}: {
  checked: boolean;
  onChange: () => void;
  title: string;
  subtitle: string;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer ${
        checked
          ? "border-primary bg-primary-container/10"
          : "border-outline-variant/60"
      } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
    >
      <input
        type="radio"
        className="mt-1 accent-primary"
        checked={checked}
        disabled={disabled}
        onChange={onChange}
      />
      <div>
        <p className="text-body-md font-semibold">{title}</p>
        <p className="text-body-sm text-on-surface-variant">{subtitle}</p>
      </div>
    </label>
  );
}
