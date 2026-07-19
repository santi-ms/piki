import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyAddresses, getMyPhone, getCityCenter } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/checkout");

  const citySlug = await getActiveCitySlug();
  const [addresses, center, phone] = await Promise.all([
    getMyAddresses(),
    getCityCenter(citySlug),
    getMyPhone(),
  ]);
  return (
    <CheckoutForm
      addresses={addresses}
      defaultLat={center.lat}
      defaultLng={center.lng}
      cityName={center.name}
      initialPhone={phone ?? ""}
    />
  );
}
