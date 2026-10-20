import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import {
  getMyAddresses,
  getMyPhone,
  getCityCenter,
  getGuestCheckoutEnabled,
} from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { CheckoutForm } from "./checkout-form";
import { getMisCupones } from "@/lib/cupones";

export default async function CheckoutPage() {
  const [user, invitadoHabilitado] = await Promise.all([
    getCurrentUser(),
    getGuestCheckoutEnabled(),
  ]);

  // Con el pedido sin cuenta apagado, todo sigue igual que siempre: sin sesión
  // se va a iniciar sesión.
  if (!user && !invitadoHabilitado) redirect("/iniciar-sesion?next=/checkout");

  // Invitado es tanto el que todavía no tiene sesión como el que ya tiene una
  // anónima de un pedido anterior. A los dos hay que pedirles nombre, y los dos
  // pagan sólo con Mercado Pago.
  const esInvitado = !user || user.is_anonymous === true;

  const citySlug = await getActiveCitySlug();
  const [addresses, center, phone, misCupones] = await Promise.all([
    getMyAddresses(),
    getCityCenter(citySlug),
    getMyPhone(),
    getMisCupones(),
  ]);

  // Las direcciones guardadas no tienen ciudad: se listaban todas, así que
  // alguien que había pedido en Oberá y ahora está en El Dorado podía elegir
  // su dirección vieja. El pedido se cotizaba contra el comercio equivocado y
  // moría recién en el control de cobertura, sin decir por qué. Se filtran por
  // cercanía al centro de la ciudad activa — el mismo criterio que después
  // aplica create_order, así que lo que se ofrece es lo que se puede pedir.
  const CITY_RADIUS_KM = 30;
  const kmFromCenter = (lat: number, lng: number) => {
    const R = 6371;
    const rad = (v: number) => (v * Math.PI) / 180;
    const dLat = rad(lat - center.lat);
    const dLng = rad(lng - center.lng);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(center.lat)) * Math.cos(rad(lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  const cityAddresses = addresses.filter((a) => {
    const lat = (a as { lat?: number | null }).lat;
    const lng = (a as { lng?: number | null }).lng;
    // Sin coordenadas no podemos ubicarla: se muestra igual y la frena el
    // aviso de "marcá tu ubicación en el mapa" que ya existe.
    if (typeof lat !== "number" || typeof lng !== "number") return true;
    return kmFromCenter(lat, lng) <= CITY_RADIUS_KM;
  });

  return (
    <CheckoutForm
      key={`${user?.id ?? "guest"}:${citySlug ?? "none"}`}
      userId={user?.id ?? null}
      citySlug={citySlug ?? "none"}
      addresses={cityAddresses}
      defaultLat={center.lat}
      defaultLng={center.lng}
      cityName={center.name}
      initialPhone={phone ?? ""}
      misCupones={misCupones}
      esInvitado={esInvitado}
    />
  );
}
