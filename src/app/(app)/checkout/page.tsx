import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getMyAddresses, OBERA_CENTER } from "@/lib/queries";
import { CheckoutForm } from "./checkout-form";

export default async function CheckoutPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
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
