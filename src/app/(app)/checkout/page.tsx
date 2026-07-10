import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyAddresses, getCityCenter } from "@/lib/queries";
import { getActiveCitySlug } from "@/lib/city";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/checkout");

  const citySlug = await getActiveCitySlug();
  const [addresses, center] = await Promise.all([
    getMyAddresses(),
    getCityCenter(citySlug),
  ]);
  return (
    <CheckoutForm
      addresses={addresses}
      defaultLat={center.lat}
      defaultLng={center.lng}
      cityName={center.name}
    />
  );
}
