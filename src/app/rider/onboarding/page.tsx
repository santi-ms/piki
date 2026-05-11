import { redirect } from "next/navigation";
import { getMyRider } from "@/lib/rider-queries";
import { OnboardingForm } from "./onboarding-form";

export default async function RiderOnboarding() {
  const existing = await getMyRider();
  if (existing) redirect("/rider");
  return <OnboardingForm />;
}
