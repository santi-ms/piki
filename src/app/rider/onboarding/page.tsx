import { redirect } from "next/navigation";
import { getMyRider } from "@/lib/rider-queries";
import { getCurrentUser } from "@/lib/supabase/auth";
import { OnboardingForm } from "./onboarding-form";

export default async function RiderOnboarding() {
  const user = await getCurrentUser();
  if (!user) redirect("/iniciar-sesion?next=/rider/onboarding");
  const existing = await getMyRider();
  if (existing) redirect("/rider");
  return <OnboardingForm userId={user.id} />;
}
