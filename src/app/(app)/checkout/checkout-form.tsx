"use client";

import { useEffect, useRef, useState, useTransition, useSyncExternalStore } from "react";
import { pedirUbicacion } from "@/lib/geolocate";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/lib/cart-store";
import { formatARS, formatDateTimeAR, mpServiceFee } from "@/lib/utils";
import { checkoutAction, validateCouponAction } from "@/app/(app)/carrito/actions";
import { createClient } from "@/lib/supabase/client";
import dynamic from "next/dynamic";
import { MapPin, Clock, Loader2, Bike, ShoppingBag, Wallet, Gift } from "@/components/icons";
import { toast } from "sonner";
import { cityBounds } from "@/lib/geo";
import { AddressAutocomplete } from "@/components/address-autocomplete";
import type { PlaceLocation } from "@/lib/places";
import type { CuponPropio } from "@/lib/cupones";
import { etiquetaCupon, vencimientoCupon } from "@/lib/cupon-label";
import { EmptyHero } from "@/components/empty-state";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Input } from "@/components/ui/input";
import { usablePhone, usableGuestName } from "@/lib/checkout-validation";
import { readCheckoutDraft, saveCheckoutDraft, removeCheckoutDraft } from "@/lib/checkout-draft";
import { PageHeader } from "@/components/ui/page-header";

// Leaflet touches `window` at import time and is only needed when the
// 'Nueva dirección' tab is in use, so lazy-load it.
const LocationPicker = dynamic(
  () =>
    import("@/components/location-picker").then((m) => ({
      default: m.LocationPicker,
    })),
  { ssr: false },
);

const subscribeHydration = () => () => {};
const clientHydrated = () => true;
const serverHydrated = () => false;

type DeliveryQuote =
  | { status: "idle" }
  | { status: "loading" }
  | {
      status: "ok";
      distance_km: number;
      // Lo que paga el cliente con la promo de plataforma ya aplicada.
      delivery_fee: number;
      free_delivery: boolean;
      // La tarifa real sin promo, para mostrar el tachado.
      full_delivery_fee: number;
      // Lo que paga el cliente si CUALQUIER beneficio de envío gratis aplica
      // (promo o cupón): el envío gratis tiene tope y el excedente es suyo.
      free_delivery_customer_fee: number;
    }
  | { status: "error"; error: string };

type AppliedCoupon = {
  code: string;
  discount: number;
  free_delivery: boolean;
  description: string | null;
};

type CouponValidationResult = {
  ok: boolean;
  error?: string;
  coupon_id?: string;
  code?: string;
  discount?: number;
  free_delivery?: boolean;
  description?: string | null;
};

// Rough average rider speed in km/h. Used only for showing an ETA to the
// customer; the actual delivery fee is computed server-side.
const AVG_RIDER_SPEED_KMH = 25;

// Cupón de bienvenida: se intenta aplicar solo, sin que el cliente tenga
// que buscar ningún código. max_uses_per_user=1 en el cupón (ver migración
// 47) hace que solo prenda en el primer pedido de cada usuario — en los
// siguientes, validate_coupon lo rechaza en silencio y no mostramos nada.
const WELCOME_COUPON_CODE = "Piki2500";

// La primera entrega posible de un comercio por encargo, como string para el
// <input type="datetime-local">: hoy a la hora que entregan si todavía llega
// con los 30 minutos de anticipación que exige create_order, si no mañana.
// Vive afuera del componente porque usa el reloj, y el linter de React no
// deja leer Date.now() adentro del render.
function primeraEntrega(desdeHHMM: string): string {
  const [hh, mm] = desdeHHMM.split(":").map(Number);
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  if (d.getTime() < Date.now() + 30 * 60 * 1000) {
    d.setDate(d.getDate() + 1);
  }
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type SavedAddress = {
  id: string;
  label: string;
  street: string;
  number: string | null;
  apartment: string | null;
  neighborhood: string | null;
  reference: string | null;
  is_default: boolean;
  // Direcciones viejas guardadas con el pin en el centro (sin ubicación real).
  // create_order las rechaza; las frenamos acá antes de confirmar.
  at_center?: boolean;
};

type Props = {
  userId: string | null;
  citySlug: string;
  addresses: SavedAddress[];
  defaultLat: number;
  defaultLng: number;
  cityName: string;
  initialPhone: string;
  // Los cupones que la persona ya tiene ganados. Van como prop y no se piden
  // desde el cliente porque la lista no cambia mientras dura el checkout.
  misCupones: CuponPropio[];
  /**
   * Pedido sin cuenta: la persona no tiene sesión, o tiene una anónima de un
   * pedido anterior. Cambia tres cosas: se le pide el nombre (que a un
   * registrado le sale del perfil), paga sólo con Mercado Pago, y la sesión
   * anónima se crea recién al confirmar.
   */
  esInvitado: boolean;
};

export function CheckoutForm({
  userId,
  citySlug,
  addresses,
  defaultLat,
  defaultLng,
  cityName,
  initialPhone,
  misCupones,
  esInvitado,
}: Props) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated);

  const items = useCart((s) => s.items);
  const businessId = useCart((s) => s.businessId);
  const businessName = useCart((s) => s.businessName);
  const businessSlug = useCart((s) => s.businessSlug);
  const clear = useCart((s) => s.clear);
  const minOrder = useCart((s) => s.businessMinOrder);

  const [schedulingNow, setSchedulingNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setSchedulingNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  // Trackeamos InitiateCheckout una vez cuando el cliente entra al checkout
  // con items en el carrito. Sirve para Meta Pixel optimization.
  useEffect(() => {
    if (!hydrated || !businessId || items.length === 0) return;
    const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);
    import("@/components/meta-pixel").then((m) => {
      m.trackPixelEvent("InitiateCheckout", {
        num_items: items.reduce((a, i) => a + i.quantity, 0),
        value: subtotal,
        currency: "ARS",
        content_ids: items.map((i) => i.productId),
      });
    });
    // Solo una vez al montar con cart no vacío.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  const [addressMode, setAddressMode] = useState<"saved" | "new">(
    addresses.length ? "saved" : "new",
  );
  const [savedId, setSavedId] = useState<string>(
    addresses.find((a) => a.is_default)?.id ?? addresses[0]?.id ?? "",
  );
  const [paymentMethod, setPaymentMethod] = useState<"mercadopago" | "cash">(
    "mercadopago",
  );
  const [cashChangeFor, setCashChangeFor] = useState("");
  const [phone, setPhone] = useState(initialPhone);
  // Sólo para invitados. A un registrado el nombre le sale del perfil, y el
  // comercio y el repartidor lo leen de ahí; un invitado saldría como
  // "Usuario", que es lo que handle_new_user pone cuando no hay metadata.
  const [nombre, setNombre] = useState("");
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
  // De dónde salió el punto. Ya no hay geocoding automático: el buscador de
  // Google devuelve la puerta (interpola alturas, cosa que Nominatim no hace) y
  // si el cliente arrastra el pin, gana el pin. Nada adivina la ubicación
  // mientras se escribe — así se mandaban pedidos a cuadras de distancia.
  const [coordsFromGoogle, setCoordsFromGoogle] = useState(false);
  const [coordsManual, setCoordsManual] = useState(false);
  const [locating, setLocating] = useState(false);

  // Guard against double-submission. `pending` from useTransition only flips
  // after React's next render, leaving a small window where two fast clicks
  // could both fire the action. The ref flips synchronously.
  const submitLockRef = useRef(false);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [contactTouched, setContactTouched] = useState({ name: false, phone: false });
  const draftKey = `piki-checkout:v1:${userId ?? "guest"}:${citySlug}:${businessId ?? "none"}`;
  const recoveryKey = `piki-payment:v1:${userId ?? "guest"}:${businessId ?? "none"}`;
  const [loadedDraftKey, setLoadedDraftKey] = useState<string | null>(null);
  useEffect(() => {
    if (!hydrated || !businessId) return;
    const draft = readCheckoutDraft(draftKey);
    if (draft) {
      // Restaurar una sesión externa requiere una única sincronización al montar.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhone(draft.phone); setNombre(draft.nombre); setNotes(draft.notes);
      setAddressMode(draft.addressMode); setSavedId(draft.savedId);
      setNa(draft.na); setCoords(draft.coords);
      setCoordsFromGoogle(draft.coordsFromGoogle); setCoordsManual(draft.coordsManual);
    }
    let cancelled = false;
    try {
      const saved = JSON.parse(sessionStorage.getItem(recoveryKey) ?? "null");
      if (saved?.expiresAt > Date.now() && typeof saved.orderId === "string" && /^[0-9a-f-]{36}$/i.test(saved.orderId)) {
        createClient().from("orders").select("status").eq("id", saved.orderId).maybeSingle().then(({ data, error: readError }) => {
          if (cancelled) return;
          // Si falla la red, conservar la recuperación: nunca invitar a duplicar.
          if (readError || data?.status === "pending_payment") setPendingOrderId(saved.orderId);
          else { setPendingOrderId(null); removeCheckoutDraft(recoveryKey); }
          setLoadedDraftKey(draftKey);
        });
        return () => { cancelled = true; };
      } else { sessionStorage.removeItem(recoveryKey); }
    } catch { /* Recuperación opcional si el navegador bloquea almacenamiento. */ }
    setLoadedDraftKey(draftKey);
  }, [hydrated, businessId, draftKey, recoveryKey]);
  useEffect(() => {
    if (loadedDraftKey !== draftKey || !businessId || pendingOrderId) return;
    saveCheckoutDraft(draftKey, { phone, nombre, notes, addressMode, savedId, na, coords, coordsFromGoogle, coordsManual });
  }, [loadedDraftKey, draftKey, businessId, pendingOrderId, phone, nombre, notes, addressMode, savedId, na, coords, coordsFromGoogle, coordsManual]);

  const openPayment = async (orderId: string) => {
    try {
      const response = await fetch("/api/mp/preference", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await response.json();
      if (!response.ok || !data.checkoutUrl) {
        setError(data.error ?? "No pudimos abrir Mercado Pago. Tu pedido está guardado; podés reintentar el pago.");
        return;
      }
      window.location.href = data.checkoutUrl;
    } catch {
      setError("Se cortó la conexión. Tu pedido está guardado; reintentá el pago cuando vuelva la señal.");
    } finally { submitLockRef.current = false; }
  };


  const [quote, setQuote] = useState<DeliveryQuote>({ status: "idle" });
  const [prepMinutes, setPrepMinutes] = useState<number | null>(null);
  const [acceptsScheduled, setAcceptsScheduled] = useState(false);
  // Comercio que trabaja por encargo: toma pedidos en su horario y entrega
  // después, desde `entregaDesde` ("HH:MM"). Nunca "para ahora".
  const [soloEncargo, setSoloEncargo] = useState(false);
  const [entregaDesde, setEntregaDesde] = useState<string | null>(null);
  // Si el comercio acepta efectivo (además de MP). false = solo Mercado Pago.
  const [acceptsCash, setAcceptsCash] = useState(true);
  const [businessLocation, setBusinessLocation] = useState<
    { lat: number; lng: number; name: string | null } | null
  >(null);

  // 'now' or 'scheduled'. Default = now.
  const [timing, setTiming] = useState<"now" | "scheduled">("now");
  // ISO local datetime string used by <input type="datetime-local">. Defaults
  // to one hour from now rounded to the next 15 minutes.
  const [scheduledLocal, setScheduledLocal] = useState(() => {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });

  const subtotal = items.reduce((acc, i) => acc + i.quantity * i.price, 0);

  // Cargo de servicio (5% del subtotal), en ambos métodos y a cargo del
  // cliente. Va siempre a Piki. Quien entrega cobra el envío y nada más: en
  // Mercado Pago se lo transfiere Piki, y en efectivo se lo descuenta del
  // total que cobra en la puerta.
  //
  // No confundir con la comisión que Mercado Pago cobra por procesar el pago:
  // esa se la descuentan al comercio (es el collector del split) y Piki no la
  // paga ni la percibe. Verificado sobre pagos reales — a Piki le entra el
  // marketplace_fee completo, sin deducciones.
  const serviceFee = mpServiceFee(subtotal);

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(
    null,
  );
  const [couponLoading, setCouponLoading] = useState(false);

  const applyCoupon = async (codigo?: string) => {
    const code = (codigo ?? couponInput).trim();
    if (!code) return;
    setCouponLoading(true);
    try {
      const result = await validateCouponAction(code, subtotal, businessId);
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      const payload = result.data as CouponValidationResult | null;
      if (!payload || !payload.ok) {
        toast.error(payload?.error ?? "Cupón inválido.");
        return;
      }
      setAppliedCoupon({
        code: payload.code ?? code.toUpperCase(),
        discount: Number(payload.discount ?? 0),
        free_delivery: Boolean(payload.free_delivery),
        description: payload.description ?? null,
      });
      setCouponInput("");
      toast.success("Cupón aplicado.");
    } finally {
      setCouponLoading(false);
    }
  };

  const removeCoupon = () => setAppliedCoupon(null);

  // Intenta aplicar el cupón de bienvenida una sola vez, apenas conocemos el
  // subtotal — sin tocar couponInput ni mostrar loading, para que no compita
  // visualmente con un cupón que el cliente esté por cargar a mano. Si
  // falla (ya lo usó antes, no está activo, etc.) no mostramos ningún error;
  // es silencioso a propósito.
  const welcomeTriedRef = useRef(false);
  useEffect(() => {
    if (welcomeTriedRef.current) return;
    // A un invitado no se le intenta: validate_coupon rechaza a las cuentas
    // anónimas (migración 138), porque "un cupón por persona" con cuentas
    // descartables es "un cupón por cada vez que borrás el navegador". Pedirlo
    // igual sería gastar un viaje al servidor para que conteste que no.
    if (esInvitado) return;
    // businessId entra al guard además de a las dependencias: validate_coupon
    // ahora valida contra el comercio, y el intento se marca como hecho una
    // sola vez. Si saliera antes de que hidrate el carrito, se gastaría el
    // único intento con el comercio en null. Con el guard, espera y reintenta
    // en el render siguiente.
    if (!hydrated || subtotal <= 0 || appliedCoupon || !businessId) return;
    welcomeTriedRef.current = true;
    (async () => {
      try {
        const result = await validateCouponAction(WELCOME_COUPON_CODE, subtotal, businessId);
        if ("error" in result) return;
        const payload = result.data as CouponValidationResult | null;
        if (!payload?.ok) return;
        setAppliedCoupon({
          code: payload.code ?? WELCOME_COUPON_CODE,
          discount: Number(payload.discount ?? 0),
          free_delivery: Boolean(payload.free_delivery),
          description: payload.description ?? null,
        });
        toast.success("🎉 Te aplicamos tu cupón de bienvenida");
      } catch {
        // silencioso — no molestar con un error por un cupón automático
      }
    })();
  }, [hydrated, subtotal, appliedCoupon, businessId, esInvitado]);

  // Antes acá corría un geocoding contra Nominatim que adivinaba la ubicación
  // mientras el cliente escribía. Se eliminó: no interpola alturas, así que
  // cuando el número no estaba mapeado devolvía el punto genérico de la calle
  // y ese punto se guardaba como la casa del cliente. Ahora la ubicación sale
  // del buscador de Google (AddressAutocomplete) o del pin, nunca de adivinar.

  // Fetch business prep time + accepts_scheduled + location once we know
  // the business id. Location is rendered as a fixed pin on the map so the
  // customer sees how far they are from the comercio.
  useEffect(() => {
    if (!businessId) return;
    const supabase = createClient();
    let cancelled = false;
    supabase
      .from("businesses")
      .select(
        "avg_prep_time_minutes, accepts_scheduled, accepts_cash, solo_encargo, entrega_desde",
      )
      .eq("id", businessId)
      .maybeSingle()
      .then(async ({ data }) => {
        if (cancelled) return;
        setPrepMinutes(data?.avg_prep_time_minutes ?? null);
        setAcceptsScheduled(data?.accepts_scheduled ?? false);
        const encargo = data?.solo_encargo ?? false;
        // Postgres devuelve el time como "21:00:00"; el input quiere "21:00".
        const desde = data?.entrega_desde ? String(data.entrega_desde).slice(0, 5) : null;
        setSoloEncargo(encargo);
        setEntregaDesde(desde);
        if (encargo && desde) {
          // Por encargo no hay "para ahora": arranca en Programar, apuntando a
          // la primera entrega posible — hoy a la hora que entregan, o mañana
          // si hoy ya pasó. El servidor igual valida; esto es para que el
          // cliente no tenga que adivinar un horario y comerse un rechazo.
          setTiming("scheduled");
          setScheduledLocal(primeraEntrega(desde));
        }
        // Dos motivos para no ofrecer efectivo: que el comercio lo haya
        // apagado, o que su deuda con Piki pase el tope. Lo segundo lo decide
        // business_cash_blocked() en la base, que es la MISMA función que
        // valida create_order — si acá mostráramos otra cosa, el cliente
        // armaría todo el pedido para que el servidor se lo rechace al final.
        const cashOk = data?.accepts_cash ?? true;
        let blocked = false;
        if (cashOk) {
          const { data: isBlocked } = await supabase.rpc(
            "business_cash_blocked",
            { p_business_id: businessId },
          );
          blocked = Boolean(isBlocked);
        }
        if (cancelled) return;
        // Un invitado NUNCA paga en efectivo, sin importar lo que acepte el
        // comercio: el pedido nace cocinándose y se cobra en la puerta, y una
        // cuenta sin dueño que no aparece deja al comercio y al repartidor con
        // la pérdida. Esto espeja el candado que ya está en el trigger de la
        // base (migración 138); acá sólo se evita ofrecer algo que el servidor
        // va a rechazar.
        const cashAvailable = cashOk && !blocked && !esInvitado;
        setAcceptsCash(cashAvailable);
        // Si el efectivo no está disponible, forzamos MP (por si venía elegido).
        if (!cashAvailable) setPaymentMethod("mercadopago");
      });
    supabase
      .rpc("get_business_location", { p_business_id: businessId })
      .then(({ data }) => {
        if (cancelled || !data) return;
        const loc = data as {
          lat?: number;
          lng?: number;
          name?: string | null;
        };
        if (typeof loc.lat === "number" && typeof loc.lng === "number") {
          setBusinessLocation({
            lat: loc.lat,
            lng: loc.lng,
            name: loc.name ?? null,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [businessId, esInvitado]);

  // Re-quote distance + fee whenever the address selection changes.
  useEffect(() => {
    if (!businessId) {
      // La cotización se invalida al cambiar el recurso externo consultado.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setQuote({ status: "idle" });
      return;
    }
    let cancelled = false;
    const supabase = createClient();
    const isDefaultCoords =
      Math.abs(coords.lat - defaultLat) < 0.0001 &&
      Math.abs(coords.lng - defaultLng) < 0.0001 &&
      !coordsFromGoogle &&
      !coordsManual;
    // p_subtotal va siempre: el envío gratis de los jueves pide un mínimo, y
    // sin este dato el preview cobraría el envío que create_order después no
    // cobra — el cliente vería un precio y pagaría otro.
    let args:
      | { p_business_id: string; p_address_id: string; p_subtotal: number }
      | { p_business_id: string; p_lat: number; p_lng: number; p_subtotal: number }
      | null = null;
    if (addressMode === "saved") {
      if (savedId)
        args = { p_business_id: businessId, p_address_id: savedId, p_subtotal: subtotal };
    } else if (!isDefaultCoords) {
      args = {
        p_business_id: businessId,
        p_lat: coords.lat,
        p_lng: coords.lng,
        p_subtotal: subtotal,
      };
    }
    if (!args) {
      setQuote({ status: "idle" });
      return;
    }
    setQuote({ status: "loading" });
    const t = setTimeout(() => {
      supabase
        .rpc("quote_delivery", args)
        .then(({ data, error }) => {
          if (cancelled) return;
          if (error) {
            setQuote({ status: "error", error: error.message });
            return;
          }
          const payload = data as
            | {
                ok: boolean;
                error?: string;
                distance_km?: number;
                delivery_fee?: number;
                free_delivery?: boolean;
              }
            | null;
          if (!payload) {
            setQuote({ status: "error", error: "No pude calcular el envío." });
            return;
          }
          if (!payload.ok) {
            setQuote({
              status: "error",
              error: payload.error ?? "No podemos entregar a esa dirección.",
            });
            return;
          }
          setQuote({
            status: "ok",
            distance_km: Number(payload.distance_km ?? 0),
            delivery_fee: Number(payload.delivery_fee ?? 0),
            free_delivery: Boolean(payload.free_delivery),
            full_delivery_fee: Number(
              (payload as { full_delivery_fee?: number }).full_delivery_fee ??
                payload.delivery_fee ??
                0,
            ),
            // Fallback 0 = comportamiento viejo (gratis del todo) si el RPC
            // todavía no devuelve el campo.
            free_delivery_customer_fee: Number(
              (payload as { free_delivery_customer_fee?: number })
                .free_delivery_customer_fee ?? 0,
            ),
          });
        });
    }, 250); // small debounce so typing coords doesn't spam the RPC
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [
    businessId,
    addressMode,
    savedId,
    coords.lat,
    coords.lng,
    coordsFromGoogle,
    coordsManual,
    defaultLat,
    defaultLng,
    // Sin esto, agregar un producto que cruza los $10.000 del jueves no volvía
    // a pedir la cotización: el envío seguía mostrándose cobrado.
    subtotal,
  ]);

  if (!hydrated || (businessId && loadedDraftKey !== draftKey)) {
    return (
      <div className="max-w-2xl mx-auto px-4 pt-safe-6 pb-28 space-y-4">
        <div className="flex items-center gap-3 mb-6">
          <div className="size-10 rounded-full bg-surface-container-high animate-shimmer shrink-0" />
          <div className="h-6 w-44 rounded-lg bg-surface-container-high animate-shimmer" />
        </div>
        {[1, 2, 3].map((n) => (
          <div key={n} className="bg-surface-container-lowest rounded-2xl p-5 shadow-card space-y-3">
            <div className="h-5 w-1/3 rounded bg-surface-container-high animate-shimmer" />
            <div className="h-12 w-full rounded-xl bg-surface-container-high animate-shimmer" />
            <div className="h-12 w-full rounded-xl bg-surface-container-high animate-shimmer" />
          </div>
        ))}
      </div>
    );
  }

  if (pendingOrderId) {
    return (
      <div className="max-w-lg mx-auto px-4 pt-safe-5 pb-28">
        <PageHeader title="Continuar con el pago" backHref="/pedidos" />
        <div className="rounded-2xl bg-surface-container-lowest p-5 space-y-4">
          <p className="text-body-md">Tu pedido ya está creado. Podés abrir Mercado Pago otra vez sin crear otro pedido.</p>
          {error && <p role="alert" className="text-body-sm rounded-xl bg-error-container text-on-error-container p-3">{error}</p>}
          <button type="button" disabled={pending} className={buttonClasses({ className: "w-full", size: "lg" })} onClick={() => {
            if (submitLockRef.current) return;
            submitLockRef.current = true; setError(null);
            startTransition(() => openPayment(pendingOrderId));
          }}>{pending ? "Abriendo Mercado Pago…" : "Reintentar pago"}</button>
          <Link className="min-h-11 flex items-center justify-center text-primary font-semibold" href={`/pedidos/${pendingOrderId}`}>Ver estado del pedido</Link>
          <Link className="min-h-11 flex items-center justify-center text-on-surface-variant" href="/contacto">Necesito ayuda</Link>
        </div>
      </div>
    );
  }

  if (items.length === 0 || !businessId) {
    return (
      <EmptyHero
        icon={ShoppingBag}
        title="Tu carrito está vacío"
        description="Agregá productos antes de finalizar el pedido."
        action={
          <Link href="/inicio" className={buttonClasses({ size: "lg" })}>
            Ver comercios
          </Link>
        }
      />
    );
  }

  // Elegir del buscador de Google llena los campos y deja el pin en la puerta.
  // La altura viene interpolada, que es justo lo que Nominatim no hacía.
  const onPickPlace = (place: PlaceLocation) => {
    setCoords({ lat: place.lat, lng: place.lng });
    setCoordsFromGoogle(true);
    setCoordsManual(false);
    setNa((prev) => ({
      ...prev,
      street: place.street ?? prev.street,
      number: place.number ?? prev.number,
      neighborhood: place.neighborhood ?? prev.neighborhood,
    }));
  };

  const useMyLocation = async () => {
    setLocating(true);
    const r = await pedirUbicacion("Podés arrastrar el pin en el mapa.");
    setLocating(false);
    if (!r.ok) {
      toast.error(r.mensaje);
      return;
    }
    setCoords(r.coords);
    setCoordsFromGoogle(false);
    setCoordsManual(true);
  };

  const usingDefaultCoords =
    !coordsFromGoogle &&
    !coordsManual &&
    Math.abs(coords.lat - defaultLat) < 0.0001 &&
    Math.abs(coords.lng - defaultLng) < 0.0001;

  // Un invitado puede volver con la sesión anónima de un pedido anterior. En
  // ese caso NO hay que crear otra: perdería sus pedidos y sumaría una fila
  // más a auth.users por nada.
  const haySesion = async () => {
    const { data } = await createClient().auth.getSession();
    return Boolean(data.session);
  };

  const submit = () => {
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setError(null);
    startTransition(async () => {
      try {
      const scheduledFor =
        timing === "scheduled" && (acceptsScheduled || soloEncargo)
          ? new Date(scheduledLocal).toISOString()
          : undefined;
      // La cuenta anónima se crea acá y no al abrir el checkout: cada visita
      // que sólo mira dejaría una fila permanente en auth.users, y esas filas
      // cuentan como usuarios activos del plan de Supabase. Recién cuando
      // alguien confirma vale la pena.
      if (esInvitado && !(await haySesion())) {
        const { error: anonErr } = await createClient().auth.signInAnonymously();
        if (anonErr) {
          setError(
            "No pudimos continuar sin cuenta. Probá iniciar sesión, o escribinos.",
          );
          submitLockRef.current = false;
          return;
        }
      }

      const result = await checkoutAction({
        businessId,
        customerName: esInvitado ? nombre.trim() : undefined,
        items: items.map((i) => ({
          product_id: i.productId,
          quantity: i.quantity,
          options: i.selectedOptions?.map((o) => o.option_id),
        })),
        paymentMethod,
        phone: phone.trim(),
        cashChangeFor:
          paymentMethod === "cash" && cashChangeFor.trim()
            ? Number(cashChangeFor)
            : undefined,
        customerNotes: notes || undefined,
        addressId: addressMode === "saved" ? savedId : undefined,
        scheduledFor,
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
        couponCode: appliedCoupon?.code,
      });
      if (result && "error" in result) {
        setError(result.error);
        submitLockRef.current = false;
        return;
      }

      if (result && "orderId" in result) {
        removeCheckoutDraft(draftKey);
        if (paymentMethod === "cash") {
          clear();
          router.push(`/pedidos/${result.orderId}?nuevo=1`);
          return;
        }
        setPendingOrderId(result.orderId);
        // La sesión anónima puede haberse creado en este mismo intento.
        const { data: sessionData } = await createClient().auth.getSession();
        const currentRecoveryKey = `piki-payment:v1:${sessionData.session?.user.id ?? userId ?? "guest"}:${businessId}`;
        try {
          sessionStorage.setItem(currentRecoveryKey, JSON.stringify({ orderId: result.orderId, expiresAt: Date.now() + 45 * 60 * 1000 }));
        } catch { /* La recuperación en memoria sigue disponible. */ }
        await openPayment(result.orderId);
        return;
      }
      } catch (err) {
        // Sin esto, cualquier corte de red durante checkoutAction (o una fecha
        // inválida al armar scheduledFor) dejaba submitLockRef en true para
        // siempre: el botón volvía a verse habilitado pero cada toque salía por
        // el `return` de arriba, sin spinner, sin error y sin nada. La única
        // salida era recargar la página, justo en el momento de la conversión.
        console.error("[checkout] submit:", err);
        setError(
          "No pudimos confirmar el pedido. Revisá tu conexión e intentá de nuevo.",
        );
        submitLockRef.current = false;
      }
    });
  };

  // Datetime-local input bounds for scheduling (30min → 7 days).
  const minScheduled = new Date(schedulingNow + 30 * 60 * 1000);
  const maxScheduled = new Date(schedulingNow + 7 * 24 * 60 * 60 * 1000);
  const toLocal = (d: Date) => {
    const pad = (n: number) => n.toString().padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  // Si el geocode nunca resolvió (o falló) y el cliente nunca arrastró el
  // pin ni usó "Usar mi ubicación", coords se queda pegado en el centro de
  // la ciudad — eso silenciosamente guardaba direcciones nuevas ahí,
  // pagando de menos el envío real (o directamente mandando al rider a un
  // punto que no es la casa del cliente). Bloqueamos el submit hasta que
  // haya una ubicación real.
  const newAddressValid =
    addressMode === "new"
      ? na.street.trim().length > 0 && !usingDefaultCoords
      : addresses.some((address) => address.id === savedId);
  // Dirección guardada elegida que quedó con el pin en el centro: create_order
  // la va a rechazar, así que la frenamos acá y le decimos al cliente cómo
  // arreglarla, en vez de dejarlo confirmar y comerse el error.
  const selectedSaved =
    addressMode === "saved"
      ? addresses.find((a) => a.id === savedId) ?? null
      : null;
  const savedAtCenter = Boolean(selectedSaved?.at_center);
  const quoteReady = quote.status === "ok";
  // El rider necesita poder contactar al cliente si no encuentra la
  // dirección — muchas cuentas nunca cargaron teléfono al registrarse.
  const phoneValid = usablePhone(phone);
  const nameValid = !esInvitado || usableGuestName(nombre);
  // El mínimo del comercio se comparaba SÓLO en create_order, así que el pedido
  // moría en el último tap con el mensaje crudo de Postgres ("El monto mínimo de
  // este comercio es 8000.00", sin signo peso ni separador de miles). Se compara
  // contra el subtotal, igual que la base.
  const faltaParaMinimo =
    minOrder && minOrder > subtotal ? minOrder - subtotal : 0;
  const canSubmit =
    !pending &&
    newAddressValid &&
    !savedAtCenter &&
    phoneValid &&
    nameValid &&
    quoteReady &&
    faltaParaMinimo === 0;

  const etaMinutes =
    quote.status === "ok"
      ? Math.round(
          (prepMinutes ?? 30) + (quote.distance_km / AVG_RIDER_SPEED_KMH) * 60,
        )
      : null;

  return (
    <>
    <div className="max-w-2xl mx-auto px-4 md:px-6 pt-safe-5 pb-44 md:pb-32">
      <PageHeader
        backHref="/carrito"
        title="Finalizar pedido"
        subtitle={
          <Link
            href={`/comercio/${businessSlug}`}
            className="text-label-md text-primary font-semibold truncate block"
          >
            {businessName}
          </Link>
        }
      />

      {esInvitado && (
        <Card title="Tu nombre" delay={30} className="mb-4">
          <input
            id="checkout-name"
            aria-label="Tu nombre"
            aria-invalid={contactTouched.name && !nameValid}
            aria-describedby="checkout-name-help"
            onBlur={() => setContactTouched((previous) => ({ ...previous, name: true }))}
            maxLength={80}
            type="text"
            autoComplete="name"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej: Ana Gómez"
            className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2.5 text-body-md"
          />
          <p id="checkout-name-help" className="text-body-sm text-on-surface-variant mt-1.5">
            {contactTouched.name && !nameValid ? "Ingresá tu nombre (al menos 3 letras). " : ""}
            Para que el comercio y quien te entrega sepan a quién buscar.
          </p>
        </Card>
      )}

      <Card title="Teléfono de contacto" delay={40} className="mb-4">
        <input
          id="checkout-phone"
          aria-label="Teléfono de contacto"
          autoComplete="tel"
          aria-invalid={contactTouched.phone && !phoneValid}
          aria-describedby="checkout-phone-help"
          onBlur={() => setContactTouched((previous) => ({ ...previous, phone: true }))}
          maxLength={40}
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="Ej: 3755123456"
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2.5 text-body-md"
        />
        <p id="checkout-phone-help" role={contactTouched.phone && !phoneValid ? "alert" : undefined}
          className={`text-body-sm mt-1.5 ${contactTouched.phone && !phoneValid ? "text-error" : "text-on-surface-variant"}`}>
          {contactTouched.phone && !phoneValid
            ? "Ingresá un teléfono de 8 a 15 dígitos, con código de área."
            : "Por si el rider necesita contactarte para encontrar tu dirección."}
        </p>
      </Card>

      <Card title="Dirección de entrega" delay={60} className="mb-4">
        {addresses.length > 0 && (
          <div className="flex gap-2 mb-3 text-label-md">
            <Chip
              active={addressMode === "saved"}
              onClick={() => setAddressMode("saved")}
            >
              Guardadas
            </Chip>
            <Chip
              active={addressMode === "new"}
              onClick={() => setAddressMode("new")}
            >
              Nueva
            </Chip>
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
                    {a.at_center && (
                      <p className="text-label-md text-on-error-container bg-error-container/60 rounded-lg px-2 py-1 mt-1.5">
                        ⚠️ Sin ubicación marcada. No podés pedir a esta dirección
                        — editala en{" "}
                        <Link href="/perfil/direcciones" className="underline font-semibold">
                          Mis direcciones
                        </Link>{" "}
                        (borrala y agregala marcando el punto).
                      </p>
                    )}
                  </div>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <div className="space-y-3">
            {/* El cliente elige de la lista en vez de escribir libre: no puede
                cargar una calle que no existe ni una altura sin ubicar. Los
                campos de abajo quedan editables para corregir el depto, el
                barrio o una casa sin numeración. */}
            <AddressAutocomplete
              center={{ lat: defaultLat, lng: defaultLng }}
              onPick={onPickPlace}
              label="Buscá tu dirección"
              placeholder={`Ej: San Martín 1234, ${cityName}`}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Calle"
                required
                value={na.street}
                onChange={(e) => setNa({ ...na, street: e.target.value })}
              />
              <Input
                label="Número"
                value={na.number}
                onChange={(e) => setNa({ ...na, number: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Depto / piso"
                value={na.apartment}
                onChange={(e) => setNa({ ...na, apartment: e.target.value })}
              />
              <Input
                label="Barrio"
                value={na.neighborhood}
                onChange={(e) => setNa({ ...na, neighborhood: e.target.value })}
              />
            </div>
            <Input
              label="Referencia (color de portón, timbre…)"
              value={na.reference}
              onChange={(e) => setNa({ ...na, reference: e.target.value })}
            />
            <div className="bg-surface-container-low rounded-xl px-3 py-2">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-body-sm min-w-0">
                  <MapPin className="size-4 text-primary shrink-0" />
                  <span className="truncate">
                    {coordsManual
                      ? "Marcaste el punto"
                      : coordsFromGoogle
                        ? "Ubicación encontrada"
                        : "Sin ubicación todavía"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={useMyLocation}
                  disabled={locating}
                  className="shrink-0 text-label-md font-semibold text-primary disabled:opacity-50"
                >
                  {locating ? "Localizando…" : "Usar mi ubicación"}
                </button>
              </div>
              {coordsFromGoogle && (
                <p className="text-label-md text-success mt-1">
                  Revisá que el pin esté en tu puerta. Si no, arrastralo.
                </p>
              )}
              {usingDefaultCoords && (
                <p className="text-label-md text-on-surface-variant mt-1">
                  Buscá tu dirección arriba (o tocá &ldquo;Usar mi
                  ubicación&rdquo;) para calcular el envío.
                </p>
              )}
            </div>
            <LocationPicker
              lat={coords.lat}
              lng={coords.lng}
              business={businessLocation}
              bounds={cityBounds(defaultLat, defaultLng)}
              onChange={(p) => {
                setCoords(p);
                setCoordsFromGoogle(false);
                setCoordsManual(true);
              }}
            />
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
      </Card>

      {(acceptsScheduled || soloEncargo) && (
        <Card title="¿Cuándo querés recibirlo?" delay={120} className="mb-4">
          {/* Por encargo no se elige "para ahora": el comercio cocina para más
              tarde. En vez de un chip deshabilitado que hay que explicar, se
              dice directamente cómo trabaja el comercio. */}
          {soloEncargo ? (
            <p className="text-body-sm text-on-surface mb-3">
              Este comercio trabaja por encargo
              {entregaDesde ? (
                <>
                  : toma el pedido ahora y lo entrega{" "}
                  <strong>a partir de las {entregaDesde}</strong>.
                </>
              ) : (
                "."
              )}
            </p>
          ) : (
            <div className="flex gap-2 mb-3 text-label-md">
              <Chip active={timing === "now"} onClick={() => setTiming("now")}>
                Lo antes posible
              </Chip>
              <Chip
                active={timing === "scheduled"}
                onClick={() => setTiming("scheduled")}
              >
                Programar
              </Chip>
            </div>
          )}
          {timing === "scheduled" && (
            <div>
              <label className="block">
                <span className="text-label-md text-on-surface-variant">
                  Fecha y hora
                </span>
                <input
                  type="datetime-local"
                  value={scheduledLocal}
                  min={toLocal(minScheduled)}
                  max={toLocal(maxScheduled)}
                  step={900}
                  onChange={(e) => setScheduledLocal(e.target.value)}
                  className="mt-1 w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2 text-body-md"
                />
              </label>
              <p className="text-label-md text-on-surface-variant mt-1">
                Mínimo 30 minutos desde ahora, hasta 7 días.
              </p>
            </div>
          )}
        </Card>
      )}

      <Card title="Cupón (opcional)" delay={160} className="mb-4">
        {appliedCoupon ? (
          <div className="flex items-center justify-between gap-3 bg-success/10 border border-success/40 rounded-xl px-3 py-2">
            <div className="min-w-0">
              <p className="text-body-md font-semibold text-success">
                {appliedCoupon.code}
              </p>
              <p className="text-label-md text-on-surface-variant truncate">
                {appliedCoupon.free_delivery
                  ? "Envío gratis"
                  : `Descuento ${formatARS(appliedCoupon.discount)}`}
                {appliedCoupon.description ? ` · ${appliedCoupon.description}` : ""}
              </p>
            </div>
            <button
              type="button"
              onClick={removeCoupon}
              className="text-label-md font-semibold text-on-error-container"
            >
              Quitar
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Los cupones ganados en la ruleta, tocables. Antes el código se
                mostraba una sola vez —en la pantalla siguiente al giro— y
                después no había dónde volver a verlo: para usarlo había que
                haber memorizado ocho caracteres al azar y tipearlos acá. El
                viernes 7/8 eso dio 28 giros y 0 canjes. */}
            {misCupones.length > 0 && (
              <div className="space-y-2">
                <p className="text-label-md text-on-surface-variant">
                  {misCupones.length === 1
                    ? "Tenés un cupón"
                    : `Tenés ${misCupones.length} cupones`}
                </p>
                {misCupones.map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => applyCoupon(c.code)}
                    disabled={couponLoading}
                    className="w-full flex items-center gap-3 p-3 rounded-xl border border-primary/40 bg-primary-container/10 text-left disabled:opacity-50"
                  >
                    <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Gift className="size-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-md font-semibold text-on-surface">
                        {c.description ?? etiquetaCupon(c)}
                      </p>
                      <p className="text-label-md text-on-surface-variant">
                        {vencimientoCupon(c.valid_until)}
                      </p>
                    </div>
                    <span className="text-label-md font-bold text-primary shrink-0">
                      Usar
                    </span>
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-stretch gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={
                  misCupones.length > 0 ? "¿Tenés otro código?" : "Ej: PIKI10"
                }
                className="flex-1 bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2 text-body-md uppercase"
              />
              <button
                type="button"
                onClick={() => applyCoupon()}
                disabled={couponLoading || !couponInput.trim()}
                className="px-4 rounded-xl bg-primary text-on-primary font-semibold disabled:opacity-50 flex items-center gap-2"
              >
                {couponLoading && <Loader2 className="size-4 animate-spin" />}
                Aplicar
              </button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Pago" delay={200} className="mb-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => setPaymentMethod("mercadopago")}
            className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
              paymentMethod === "mercadopago"
                ? "border-primary bg-primary-container/10"
                : "border-outline-variant/60 bg-surface-container-low"
            }`}
          >
            <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Wallet className="size-4 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-body-md font-semibold">Mercado Pago</p>
              <p className="text-body-sm text-on-surface-variant">
                Tarjeta, débito o saldo MP. Te redirigimos a Mercado Pago para completar el pago.
              </p>
            </div>
          </button>

          {acceptsCash && (
            <button
              type="button"
              onClick={() => setPaymentMethod("cash")}
              className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                paymentMethod === "cash"
                  ? "border-primary bg-primary-container/10"
                  : "border-outline-variant/60 bg-surface-container-low"
              }`}
            >
              <div className="size-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Wallet className="size-4 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-body-md font-semibold">Efectivo</p>
                <p className="text-body-sm text-on-surface-variant">
                  Le pagás al repartidor cuando te entrega el pedido.
                </p>
              </div>
            </button>
          )}

          {!acceptsCash && (
            <p className="text-label-md text-on-surface-variant px-1">
              Este comercio acepta solo Mercado Pago.
            </p>
          )}

          {acceptsCash && paymentMethod === "cash" && (
            <div className="pt-1">
              <label className="block text-body-sm text-on-surface-variant mb-1">
                ¿Necesitás cambio? (opcional)
              </label>
              <input
                type="number"
                inputMode="numeric"
                value={cashChangeFor}
                onChange={(e) => setCashChangeFor(e.target.value)}
                placeholder="Ej: pago con 50000"
                className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2 text-body-md"
              />
              <p className="text-label-md text-on-surface-variant mt-1">
                Poné con cuánto vas a pagar para que el repartidor lleve el cambio justo.
              </p>
            </div>
          )}
        </div>
      </Card>

      <Card title="Aclaraciones (opcional)" delay={240} className="mb-4">
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={3}
          placeholder="Sin cebolla, dejar en portería, etc."
          className="w-full bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded-xl px-3 py-2 text-body-md resize-none"
        />
      </Card>

      {/* Resumen del pedido */}
      <div
        className="bg-surface-container-lowest rounded-2xl p-5 shadow-card mb-4 animate-slide-up"
        style={{ animationDelay: "280ms" }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-body-md font-bold text-on-surface">Tu pedido</h3>
          <Link
            href="/carrito"
            className="text-label-md font-semibold text-primary shrink-0"
          >
            Editar
          </Link>
        </div>
        <ul className="space-y-1.5 text-body-sm mb-3">
          {items.map((i) => (
            <li key={i.lineId} className="flex justify-between gap-2">
              <span className="text-on-surface-variant min-w-0">
                {i.quantity}× {i.name}
                {i.selectedOptions && i.selectedOptions.length > 0 && (
                  <span className="block text-label-md text-on-surface-variant/80">
                    {i.selectedOptions.map((o) => o.name).join(", ")}
                  </span>
                )}
              </span>
              <span className="text-on-surface font-semibold shrink-0">
                {formatARS(i.quantity * i.price)}
              </span>
            </li>
          ))}
        </ul>
        <div className="border-t border-outline-variant/40 pt-3 space-y-1.5 text-body-sm">
          <div className="flex justify-between">
            <span className="text-on-surface-variant">Subtotal</span>
            <span className="font-semibold">{formatARS(subtotal)}</span>
          </div>
          {appliedCoupon && (appliedCoupon.discount > 0 || appliedCoupon.free_delivery) && (
            <div className="flex justify-between text-success">
              <span>
                Descuento
                {appliedCoupon.free_delivery ? " (envío gratis)" : ""}
              </span>
              <span className="font-semibold">
                -{formatARS(
                  appliedCoupon.free_delivery
                    ? quote.status === "ok"
                      ? // El cupón de envío gratis cubre hasta el tope; el
                        // descuento real es la parte subsidiada, no la tarifa.
                        quote.full_delivery_fee - quote.free_delivery_customer_fee
                      : 0
                    : appliedCoupon.discount,
                )}
              </span>
            </div>
          )}
          {serviceFee > 0 && (
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Cargo de servicio</span>
              <span className="font-semibold">{formatARS(serviceFee)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-on-surface-variant flex items-center gap-1">
              <Bike className="size-3.5 text-primary" />
              Envío{quote.status === "ok" ? ` (${quote.distance_km.toFixed(1)} km)` : ""}
            </span>
            <span className="font-semibold">
              {quote.status === "ok"
                ? appliedCoupon?.free_delivery || quote.free_delivery
                  ? quote.free_delivery_customer_fee === 0
                    ? "Gratis 🎉"
                    : // El beneficio cubre hasta el tope; lo que excede lo
                      // paga el cliente y se muestra con la tarifa tachada.
                      (
                        <>
                          <s className="text-on-surface-variant font-normal mr-1">
                            {formatARS(quote.full_delivery_fee)}
                          </s>
                          {formatARS(quote.free_delivery_customer_fee)}
                        </>
                      )
                  : formatARS(quote.delivery_fee)
                : quote.status === "loading"
                  ? "calculando…"
                  : "—"}
            </span>
          </div>
          {paymentMethod === "mercadopago" && quote.status === "ok" && (
            <p className="text-label-md text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-2 flex items-start gap-1.5">
              <Wallet className="size-3.5 text-primary shrink-0 mt-0.5" />
              <span>
                Pagás <strong>todo ahora por Mercado Pago</strong>, envío
                incluido. No tenés que darle plata a nadie en la puerta.
              </span>
            </p>
          )}
          {paymentMethod === "cash" && quote.status === "ok" && (
            <p className="text-label-md text-on-surface-variant bg-surface-container-low rounded-lg px-3 py-2 flex items-start gap-1.5">
              <Wallet className="size-3.5 text-primary shrink-0 mt-0.5" />
              <span>
                Pagás todo en efectivo al repartidor cuando te entrega —
                incluido el envío. Tené el monto listo.
              </span>
            </p>
          )}
          <div className="flex justify-between pt-2 border-t border-outline-variant/40 mt-1 text-body-md font-bold">
            <span>Total</span>
            <span className="text-primary text-headline-md">
              {quote.status === "ok"
                ? formatARS(
                    Math.max(
                      0,
                      subtotal +
                        serviceFee +
                        (appliedCoupon?.free_delivery
                        ? quote.free_delivery_customer_fee
                        : quote.delivery_fee) -
                        (appliedCoupon?.discount ?? 0),
                    ),
                  )
                : "—"}
            </span>
          </div>
        </div>
        {timing === "scheduled" ? (
          <p className="text-label-md text-on-surface-variant mt-3 flex items-center gap-1.5">
            <Clock className="size-3.5 text-primary" />
            Programado para{" "}
            {formatDateTimeAR(scheduledLocal, {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </p>
        ) : etaMinutes !== null ? (
          <p className="text-label-md text-on-surface-variant mt-3 flex items-center gap-1.5">
            <Clock className="size-3.5 text-primary" />
            Llega en aproximadamente {etaMinutes} min
          </p>
        ) : null}
        {quote.status === "error" && (
          <p className="text-body-sm text-on-error-container bg-error-container rounded-lg px-3 py-2 mt-3">
            {quote.error}
          </p>
        )}
      </div>

      {/* Aviso promo envío gratis (a cargo de Piki, no de un cupón) */}
      {quote.status === "ok" && quote.free_delivery && !appliedCoupon?.free_delivery && (
        <div className="bg-tertiary-container/30 border border-tertiary/40 rounded-2xl px-4 py-3 mb-4 flex items-start gap-3 animate-fade-up">
          <Bike className="size-5 text-tertiary shrink-0 mt-0.5" />
          {/* El envío gratis tiene tope: si la distancia lo supera, el banner
              dice cuánto cubre Piki y cuánto queda — prometer "gratis" y
              cobrar el excedente en el total es la clase de sorpresa que
              termina en reclamo. */}
          {quote.free_delivery_customer_fee === 0 ? (
            <div>
              <p className="text-body-sm font-semibold text-on-surface">
                🎉 Hoy el envío es gratis
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                Es una promo de Piki — no le tenés que pagar nada al rider por el envío.
              </p>
            </div>
          ) : (
            <div>
              <p className="text-body-sm font-semibold text-on-surface">
                🎉 Piki te cubre{" "}
                {formatARS(quote.full_delivery_fee - quote.free_delivery_customer_fee)}{" "}
                del envío
              </p>
              <p className="text-body-sm text-on-surface-variant mt-0.5">
                Tu dirección queda lejos del local, así que pagás solo la
                diferencia: {formatARS(quote.free_delivery_customer_fee)}.
              </p>
            </div>
          )}
        </div>
      )}

      {/* En efectivo se paga todo junto en la puerta. En Mercado Pago el envío
          ya viene dentro del pago online, así que no hay nada que avisar. */}
      {paymentMethod === "cash" && quote.status === "ok" && (
        <div className="bg-tertiary-container/30 border border-tertiary/40 rounded-2xl px-4 py-3 mb-4 flex items-start gap-3 animate-fade-up">
          <Bike className="size-5 text-tertiary shrink-0 mt-0.5" />
          <div>
            <p className="text-body-sm font-semibold text-on-surface">
              Pagás todo en la puerta
            </p>
            <p className="text-body-sm text-on-surface-variant mt-0.5">
              Tené{" "}
              <strong className="text-on-surface">
                {formatARS(
                  Math.max(
                    0,
                    subtotal +
                      serviceFee +
                      (appliedCoupon?.free_delivery
                        ? quote.free_delivery_customer_fee
                        : quote.delivery_fee) -
                      (appliedCoupon?.discount ?? 0),
                  ),
                )}
              </strong>{" "}
              listos cuando llegue tu pedido.
            </p>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-body-sm text-on-error-container bg-error-container rounded-xl px-4 py-3 mb-4">
          {error}
        </p>
      )}
    </div>

    {/* ── CTA fijo abajo ── */}
    <div className="fixed bottom-[var(--piki-nav-h)] md:bottom-0 inset-x-0 z-40 bg-surface-container-lowest/90 backdrop-blur-md border-t border-outline-variant/60 px-4 pt-3 pb-3 md:pb-3">
      <div className="max-w-2xl mx-auto">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (!canSubmit) {
              setContactTouched({ name: true, phone: true });
              if (!nameValid || !phoneValid) {
                document.getElementById(!nameValid ? "checkout-name" : "checkout-phone")?.focus();
                return;
              }
              if (faltaParaMinimo > 0) {
                toast.error(
                  `Te faltan ${formatARS(faltaParaMinimo)} para el mínimo de ${businessName ?? "este comercio"}.`,
                );
              } else if (!phoneValid) {
                toast.error("Ingresá un teléfono de contacto para continuar.");
              } else if (savedAtCenter) {
                toast.error(
                  "Esa dirección no tiene ubicación marcada. Editala en Mis direcciones antes de pedir.",
                );
              } else if (addressMode === "new" && !na.street.trim()) {
                toast.error("Ingresá tu dirección para continuar.");
              } else if (addressMode === "new" && usingDefaultCoords) {
                toast.error(
                  "Marcá tu ubicación en el mapa (arrastrá el pin o tocá \"Usar mi ubicación\").",
                );
              } else if (quote.status === "idle" || quote.status === "loading") {
                toast.error("Calculando el costo de envío, un momento…");
              } else if (quote.status === "error") {
                toast.error("No podemos calcular el envío a esa dirección.");
              }
              return;
            }
            submit();
          }}
          className="w-full bg-primary text-on-primary font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-floating disabled:opacity-60"
        >
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Confirmando…
            </>
          ) : !canSubmit ? (
            faltaParaMinimo > 0
              ? `Te faltan ${formatARS(faltaParaMinimo)}`
              : !nameValid
              ? "Ingresá tu nombre"
              : !phoneValid
              ? "Ingresá tu teléfono"
              : savedAtCenter
                ? "Elegí otra dirección"
                : addressMode === "new" && usingDefaultCoords
                  ? "Marcá tu ubicación en el mapa"
                  : quote.status === "loading"
                    ? "Calculando envío…"
                    : "Ingresá tu dirección"
          ) : (
            "Confirmar pedido"
          )}
        </button>
      </div>
    </div>
    </>
  );
}
