import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getMyAddresses, OBERA_CENTER } from "@/lib/queries";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/checkout");

  const addresses = await getMyAddresses();
  return (
    <CheckoutForm
      addresses={addresses}
      defaultLat={OBERA_CENTER.lat}
      defaultLng={OBERA_CENTER.lng}
    />
  );
}
