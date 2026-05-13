import { redirect } from "next/navigation";

export default function TerminosRedirect(): never {
  redirect("/legales/terminos");
}
