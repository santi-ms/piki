import { redirect } from "next/navigation";
import { getMyRider } from "@/lib/rider-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { getCities } from "@/lib/queries";
import { OnboardingForm } from "./onboarding-form";

export default async function RiderOnboarding() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/rider/onboarding");
  const existing = await getMyRider();
  if (existing) redirect("/rider");
  const cities = await getCities();
  return <OnboardingForm userId={user.id} cities={cities} />;
}
