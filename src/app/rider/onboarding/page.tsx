import { redirect } from "next/navigation";
import { getMyRider } from "@/lib/rider-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getCities } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export default async function RiderOnboarding() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/rider/onboarding");
  const existing = await getMyRider();
  if (existing) redirect("/rider");
  const supabase = await createClient();
  const [cities, { data: fleets }] = await Promise.all([
    getCities(),
    // Empresas de mandados cuyos cadetes reparten en Piki (ej. DKD). El
    // cadete marca la suya al registrarse y el dueño la ve en su panel.
    supabase.from("fleets").select("slug, name").eq("active", true).order("name"),
  ]);
  return <OnboardingForm userId={user.id} cities={cities} fleets={fleets ?? []} />;
}
