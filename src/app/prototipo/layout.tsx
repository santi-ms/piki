import type { Metadata } from "next";
import { bricolage } from "../_noche/fuente";
import "../_noche/noche.css";
import "./prototipo.css";

export const metadata: Metadata = {
  title: { absolute: "Piki · Prototipo de inicio" },
  // Es un borrador para comparar con la home actual: que Google no lo indexe
  // ni lo muestre en vez de la página de verdad.
  robots: { index: false, follow: false },
};

export default function PrototipoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className={`${bricolage.variable} proto`}>{children}</div>;
}
