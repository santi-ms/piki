import { redirect } from "next/navigation";

export default function PrivacidadRedirect(): never {
  redirect("/legales/privacidad");
}
